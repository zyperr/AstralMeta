import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SERVICIO_NO_DISPONIBLE } from '../auth/auth.constants.js';
import { EmailCode } from '../users/email-code.entity.js';
import type { EmailCodePurpose } from '../users/user.constants.js';

const VIGENCIA_MS = 15 * 60 * 1000;
const INTENTOS_MAXIMOS = 5;
const FORMATO = /^\d{6}$/;
const LARGO_MINIMO_SECRETO = 32;

/**
 * Reserva un intento en un solo UPDATE condicional, antes de comparar (R3).
 * Con pedidos en paralelo cada uno suma el suyo: ninguno se pierde.
 * $1 user_id, $2 purpose, $3 intentos máximos, $4 ahora.
 */
export const SQL_RESERVAR_INTENTO = `UPDATE email_codes SET attempts = attempts + 1
WHERE user_id = $1 AND purpose = $2 AND attempts < $3 AND expires_at > $4
RETURNING id, code_hash, attempts`;

/**
 * Códigos de 6 dígitos de un solo uso (R2-R4). Se guarda un HMAC con
 * JWT_SECRET, nunca el código: con la base sola no se pueden probar los
 * millón de valores.
 */
@Injectable()
export class EmailCodesService {
  constructor(
    @InjectRepository(EmailCode)
    private readonly repo: Repository<EmailCode>,
    private readonly config: ConfigService,
  ) {}

  /** Genera un código nuevo; reemplaza (y anula) el anterior del mismo propósito. */
  async emitir(userId: string, purpose: EmailCodePurpose): Promise<string> {
    const secreto = this.secreto();
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.repo.upsert(
      {
        user_id: userId,
        purpose,
        code_hash: this.hash(secreto, userId, purpose, codigo),
        attempts: 0,
        expires_at: new Date(Date.now() + VIGENCIA_MS),
      },
      ['user_id', 'purpose'],
    );
    return codigo;
  }

  /**
   * `true` solo para quien gasta el código correcto. El intento se reserva
   * antes de comparar, en un solo UPDATE (R3). Un formato inválido no cuenta
   * como intento; un código vencido o agotado se borra. Con `otraPrueba` en
   * `false` el intento se gasta igual que con un código incorrecto (R7).
   */
  async consumir(
    userId: string,
    purpose: EmailCodePurpose,
    codigo: string,
    otraPrueba = true,
  ): Promise<boolean> {
    if (!FORMATO.test(codigo)) return false;
    const secreto = this.secreto();
    const reservada = await this.reservarIntento(userId, purpose);
    if (!reservada) {
      await this.borrarSiNoSirve(userId, purpose);
      return false;
    }
    // Las condiciones llevan el hash leído: si mientras tanto se emitió otro
    // código, estas escrituras no lo tocan.
    const esta = { id: reservada.id, code_hash: reservada.code_hash };

    const esperado = Buffer.from(reservada.code_hash, 'hex');
    const recibido = Buffer.from(
      this.hash(secreto, userId, purpose, codigo),
      'hex',
    );
    const coincide =
      esperado.length === recibido.length &&
      timingSafeEqual(esperado, recibido);

    if (!coincide || !otraPrueba) {
      // Era el quinto intento: el código queda anulado.
      if (reservada.attempts >= INTENTOS_MAXIMOS) {
        await this.repo.delete(esta);
      }
      return false;
    }

    // Dos pedidos con el mismo código: solo uno borra la fila.
    const { affected } = await this.repo.delete(esta);
    return affected === 1;
  }

  /** La fila con el intento ya sumado, o `null` si está vencida o agotada. */
  private async reservarIntento(
    userId: string,
    purpose: EmailCodePurpose,
  ): Promise<Pick<EmailCode, 'id' | 'code_hash' | 'attempts'> | null> {
    const resultado: unknown = await this.repo.query(SQL_RESERVAR_INTENTO, [
      userId,
      purpose,
      INTENTOS_MAXIMOS,
      new Date(),
    ]);
    // Con un UPDATE, el driver de PostgreSQL devuelve `[filas, cantidad]`.
    if (!Array.isArray(resultado) || !Array.isArray(resultado[0])) {
      throw new Error('Respuesta inesperada al reservar el intento');
    }
    const [fila] = resultado[0] as Pick<
      EmailCode,
      'id' | 'code_hash' | 'attempts'
    >[];
    return fila ?? null;
  }

  /** Borra el código vencido o agotado; uno vigente o recién emitido queda. */
  private async borrarSiNoSirve(
    userId: string,
    purpose: EmailCodePurpose,
  ): Promise<void> {
    const fila = await this.repo.findOne({
      where: { user_id: userId, purpose },
    });
    if (
      fila &&
      (fila.expires_at.getTime() <= Date.now() ||
        fila.attempts >= INTENTOS_MAXIMOS)
    ) {
      await this.repo.delete({ id: fila.id, code_hash: fila.code_hash });
    }
  }

  private hash(
    secreto: string,
    userId: string,
    purpose: EmailCodePurpose,
    codigo: string,
  ): string {
    return createHmac('sha256', secreto)
      .update(`${purpose}:${userId}:${codigo}`)
      .digest('hex');
  }

  private secreto(): string {
    const valor = this.config.get<string>('JWT_SECRET')?.trim();
    if (!valor || valor.length < LARGO_MINIMO_SECRETO) {
      throw new ServiceUnavailableException(SERVICIO_NO_DISPONIBLE);
    }
    return valor;
  }
}
