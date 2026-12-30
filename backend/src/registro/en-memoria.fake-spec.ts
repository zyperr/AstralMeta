/**
 * Dobles en memoria para los tests del registro. El sufijo `-spec.ts` lo deja
 * fuera del build y fuera de los archivos de tests de Vitest.
 */
import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EMAIL_NO_ENVIADO } from '../email/email.constants.js';
import type { MensajeEmail } from '../email/email.service.js';
import type { EmailCode } from '../users/email-code.entity.js';
import { PasswordService } from '../users/password.service.js';
import type { UserRole } from '../users/user.constants.js';
import { EMAIL_EN_USO, USERNAME_EN_USO } from '../users/users.service.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';
import { SQL_RESERVAR_INTENTO } from './email-codes.service.js';
import {
  SCRIPT_CONSULTAR_LIMITE,
  SCRIPT_LIBERAR_LIMITE,
  SCRIPT_RESERVAR_LIMITE,
  SCRIPT_SUMAR_LIMITE,
} from './limite-simple.service.js';

export type UsuarioFalso = {
  id: string;
  email: string;
  password_hash: string | null;
  username: string | null;
  email_verified_at: Date | null;
  role: UserRole;
  is_active: boolean;
  token_version: number;
  password_changed_at?: Date;
  username_changed_at?: Date | null;
  deletion_scheduled_at?: Date | null;
};

export const fallo = () =>
  Promise.reject(
    Object.assign(new Error('sin conexión'), { code: 'ECONNREFUSED' }),
  );

/** Copia profunda para comparar el estado antes y después. */
export const copia = <T>(valor: T): T => structuredClone(valor);

export class UsuariosEnMemoria {
  usuarios: UsuarioFalso[] = [];
  caido = false;

  private sinHash({ password_hash: _hash, ...resto }: UsuarioFalso) {
    return { ...resto };
  }

  async findByEmail(email: string) {
    if (this.caido) return fallo();
    const buscado = normalizeEmail(email);
    const usuario = this.usuarios.find((u) => u.email === buscado);
    return usuario ? this.sinHash(usuario) : null;
  }

  async findByEmailWithPassword(email: string) {
    if (this.caido) return fallo();
    const buscado = normalizeEmail(email);
    return this.usuarios.find((u) => u.email === buscado) ?? null;
  }

  async findSessionState(id: string) {
    if (this.caido) return fallo();
    return this.usuarios.find((u) => u.id === id) ?? null;
  }

  async findIdByUsername(username: string) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find((u) => u.username === username);
    return usuario ? { id: usuario.id } : null;
  }

  async recordLogin() {
    if (this.caido) return fallo();
  }

  async crearPendiente(datos: {
    email: string;
    password_hash: string;
    username: string;
  }) {
    if (this.caido) return fallo();
    const email = normalizeEmail(datos.email);
    if (this.usuarios.some((u) => u.email === email)) {
      throw new ConflictException(EMAIL_EN_USO);
    }
    if (this.usuarios.some((u) => u.username === datos.username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    const id = randomUUID();
    this.usuarios.push({
      id,
      email,
      password_hash: datos.password_hash,
      username: datos.username,
      email_verified_at: null,
      role: 'user',
      is_active: true,
      token_version: 1,
    });
    return id;
  }

  async actualizarPendiente(
    id: string,
    password_hash: string,
    username: string,
  ) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find(
      (u) => u.id === id && u.email_verified_at === null,
    );
    if (!usuario) return false;
    if (this.usuarios.some((u) => u.id !== id && u.username === username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    Object.assign(usuario, { password_hash, username });
    return true;
  }

  /** Como `UsersService.changePassword`: hash nuevo y token_version + 1. */
  async changePassword(id: string, password: string) {
    if (this.caido) return fallo();
    const password_hash = await new PasswordService().hash(password);
    const usuario = this.usuarios.find((u) => u.id === id);
    if (!usuario) throw new NotFoundException('No se encontró el usuario');
    usuario.password_hash = password_hash;
    usuario.password_changed_at = new Date();
    usuario.token_version += 1;
  }

  /** Como el UPDATE real: solo si sigue pendiente y con la contraseña comprobada. */
  async marcarVerificado(id: string, password_hash: string, username: string) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find(
      (u) =>
        u.id === id &&
        u.email_verified_at === null &&
        u.password_hash === password_hash,
    );
    if (!usuario) return false;
    if (this.usuarios.some((u) => u.id !== id && u.username === username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    usuario.username = username;
    usuario.email_verified_at = new Date();
    return true;
  }
}

/** Ejecuta en JS los scripts Lua conocidos; el resto falla como un Redis caído. */
export class RedisEnMemoria {
  claves = new Map<string, number>();
  contadores = new Map<string, { valor: number; vence: number }>();
  caido = false;

  async existe(clave: string) {
    if (this.caido) return fallo();
    return this.claves.has(clave);
  }

  async guardarConVencimiento(clave: string, _valor: string, segundos: number) {
    if (this.caido) return fallo();
    this.claves.set(clave, segundos);
  }

  async evaluar(
    script: string,
    claves: string[],
    argumentos: string[],
  ): Promise<unknown> {
    if (this.caido) return fallo();
    const ahora = Date.now();
    for (const [clave, { vence }] of this.contadores) {
      if (vence <= ahora) this.contadores.delete(clave);
    }
    if (script === SCRIPT_CONSULTAR_LIMITE) {
      let espera = 0;
      claves.forEach((clave, i) => {
        const limite = Number(argumentos[2 * i]);
        const actual = this.contadores.get(clave);
        if (actual && actual.valor >= limite) {
          espera = Math.max(espera, Math.ceil((actual.vence - ahora) / 1000));
        }
      });
      return espera;
    }
    // Corre sin `await` intermedios: atómico como el script en Redis.
    if (script === SCRIPT_RESERVAR_LIMITE) {
      let espera = 0;
      claves.forEach((clave, i) => {
        const limite = Number(argumentos[2 * i]);
        const actual = this.contadores.get(clave);
        if (actual && actual.valor >= limite) {
          espera = Math.max(espera, Math.ceil((actual.vence - ahora) / 1000));
        }
      });
      if (espera > 0) return espera;
      claves.forEach((clave, i) => {
        const ventana = Number(argumentos[2 * i + 1]);
        const actual = this.contadores.get(clave);
        if (actual) actual.valor += 1;
        else
          this.contadores.set(clave, {
            valor: 1,
            vence: ahora + ventana * 1000,
          });
      });
      return 0;
    }
    if (script === SCRIPT_LIBERAR_LIMITE) {
      for (const clave of claves) {
        const actual = this.contadores.get(clave);
        if (!actual) continue;
        if (actual.valor <= 1) this.contadores.delete(clave);
        else actual.valor -= 1;
      }
      return 1;
    }
    if (script === SCRIPT_SUMAR_LIMITE) {
      claves.forEach((clave, i) => {
        const ventana = Number(argumentos[i]);
        const actual = this.contadores.get(clave);
        if (actual) actual.valor += 1;
        else
          this.contadores.set(clave, {
            valor: 1,
            vence: ahora + ventana * 1000,
          });
      });
      return 1;
    }
    // Sin Lua: el limitador de login usa su respaldo en memoria.
    return fallo();
  }
}

/** Repositorio de `email_codes` con las operaciones que usa el servicio. */
export class CodigosEnMemoria {
  filas: EmailCode[] = [];

  async upsert(fila: Partial<EmailCode>) {
    const anterior = this.filas.find(
      (f) => f.user_id === fila.user_id && f.purpose === fila.purpose,
    );
    this.filas = this.filas.filter((f) => f !== anterior);
    this.filas.push({ id: anterior?.id ?? randomUUID(), ...fila } as EmailCode);
  }

  /** Una copia, como una lectura real: no ve escrituras posteriores. */
  async findOne({ where }: { where: Partial<EmailCode> }) {
    const fila = this.filas.find(
      (f) => f.user_id === where.user_id && f.purpose === where.purpose,
    );
    return fila ? { ...fila } : null;
  }

  async delete(where: Partial<EmailCode>) {
    const antes = this.filas.length;
    this.filas = this.filas.filter(
      (f) =>
        !Object.entries(where).every(([k, v]) => f[k as keyof EmailCode] === v),
    );
    return { affected: antes - this.filas.length };
  }

  async update(where: Partial<EmailCode>, cambios: Partial<EmailCode>) {
    const fila = this.filas.find((f) =>
      Object.entries(where).every(([k, v]) => f[k as keyof EmailCode] === v),
    );
    if (fila) Object.assign(fila, cambios);
    return { affected: fila ? 1 : 0 };
  }

  /**
   * Emula el UPDATE condicional que reserva un intento. Corre sin `await`
   * intermedios, así que es atómico como en PostgreSQL. Devuelve lo mismo que
   * el driver `pg` para un UPDATE: `[filas, cantidad]`.
   */
  async query(sql: string, parametros: unknown[]) {
    if (sql !== SQL_RESERVAR_INTENTO) throw new Error('SQL no emulado');
    const [userId, purpose, maximo, ahora] = parametros as [
      string,
      string,
      number,
      Date,
    ];
    const fila = this.filas.find(
      (f) =>
        f.user_id === userId &&
        f.purpose === purpose &&
        f.attempts < maximo &&
        f.expires_at.getTime() > ahora.getTime(),
    );
    if (!fila) return [[], 0];
    fila.attempts += 1;
    const { id, code_hash, attempts } = fila;
    return [[{ id, code_hash, attempts }], 1];
  }
}

export class EmailFalso {
  /** Emails que salieron. */
  enviados: MensajeEmail[] = [];
  /** Todo pedido de envío, haya salido o no. */
  intentados: MensajeEmail[] = [];
  falla = false;
  /** El envío nunca termina (Resend colgado). */
  cuelga = false;

  async enviar(mensaje: MensajeEmail) {
    this.intentados.push(mensaje);
    if (this.falla) throw new ServiceUnavailableException(EMAIL_NO_ENVIADO);
    if (this.cuelga) return new Promise<void>(() => {});
    this.enviados.push(mensaje);
  }

  /** El código de 6 dígitos del último email a `to` (enviado, por defecto). */
  ultimoCodigo(to: string, lista = this.enviados): string {
    const mensaje = lista.filter((m) => m.to === to).at(-1);
    const codigo = mensaje?.text.match(/^\d{6}$/m)?.[0];
    if (!codigo) throw new Error(`No hay un código enviado a ${to}`);
    return codigo;
  }
}
