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
   * `true` solo para quien gasta el código correcto. Un formato inválido no
   * cuenta como intento; un código vencido o agotado se borra.
   */
  async consumir(
    userId: string,
    purpose: EmailCodePurpose,
    codigo: string,
  ): Promise<boolean> {
    if (!FORMATO.test(codigo)) return false;
    const secreto = this.secreto();
    const fila = await this.repo.findOne({
      where: { user_id: userId, purpose },
    });
    if (!fila) return false;
    // Las condiciones llevan el hash leído: si mientras tanto se emitió otro
    // código, estas escrituras no lo tocan.
    const esta = { id: fila.id, code_hash: fila.code_hash };

    if (
      fila.expires_at.getTime() <= Date.now() ||
      fila.attempts >= INTENTOS_MAXIMOS
    ) {
      await this.repo.delete(esta);
      return false;
    }

    const esperado = Buffer.from(fila.code_hash, 'hex');
    const recibido = Buffer.from(
      this.hash(secreto, userId, purpose, codigo),
      'hex',
    );
    const coincide =
      esperado.length === recibido.length &&
      timingSafeEqual(esperado, recibido);

    if (!coincide) {
      const intentos = fila.attempts + 1;
      if (intentos >= INTENTOS_MAXIMOS) {
        await this.repo.delete(esta);
      } else {
        await this.repo.update(
          { ...esta, attempts: fila.attempts },
          { attempts: intentos },
        );
      }
      return false;
    }

    // Dos pedidos con el mismo código: solo uno borra la fila.
    const { affected } = await this.repo.delete(esta);
    return affected === 1;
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
