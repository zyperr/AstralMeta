/**
 * Dobles en memoria para los tests de OAuth. El sufijo `-spec.ts` lo deja
 * fuera del build y fuera de los archivos de tests de Vitest.
 */
import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import {
  fallo,
  RedisEnMemoria,
  UsuariosEnMemoria,
} from '../registro/en-memoria.fake-spec.js';
import type { OAuthProvider } from '../users/user.constants.js';
import {
  EMAIL_EN_USO,
  IDENTIDAD_EN_OTRA_CUENTA,
  PROVEEDOR_YA_VINCULADO,
  USERNAME_EN_USO,
} from '../users/users.service.js';
import { ErrorProveedor } from './oauth-http.client.js';
import { SCRIPT_LEER, SCRIPT_TOMAR } from './oauth-estado.js';

export type IdentidadFalsa = {
  user_id: string;
  provider: OAuthProvider;
  provider_user_id: string;
  email: string;
};

export class UsuariosOAuthEnMemoria extends UsuariosEnMemoria {
  identidades: IdentidadFalsa[] = [];
  /** Simula que otro alta ganó la carrera dentro de `crearConIdentidad`. */
  conflictoAlCrear?: string;

  async findIdentidad(provider: OAuthProvider, provider_user_id: string) {
    if (this.caido) return fallo();
    const identidad = this.identidades.find(
      (i) => i.provider === provider && i.provider_user_id === provider_user_id,
    );
    return identidad ? { user_id: identidad.user_id } : null;
  }

  async vincularIdentidad(datos: IdentidadFalsa) {
    if (this.caido) return fallo();
    this.exigirIdentidadLibre(datos);
    if (
      this.identidades.some(
        (i) => i.user_id === datos.user_id && i.provider === datos.provider,
      )
    ) {
      throw new ConflictException(PROVEEDOR_YA_VINCULADO);
    }
    this.identidades.push({ ...datos });
  }

  async crearConIdentidad(datos: {
    email: string;
    username: string;
    provider: OAuthProvider;
    provider_user_id: string;
  }) {
    if (this.caido) return fallo();
    if (this.conflictoAlCrear) {
      throw new ConflictException(this.conflictoAlCrear);
    }
    // Como la transacción real: borra la cuenta pendiente con ese email y
    // crea la nueva; si algo falla, no cambia nada.
    const restantes = this.usuarios.filter(
      (u) =>
        !(
          u.email === datos.email &&
          u.email_verified_at === null &&
          u.role === 'user'
        ),
    );
    if (restantes.some((u) => u.email === datos.email)) {
      throw new ConflictException(EMAIL_EN_USO);
    }
    if (restantes.some((u) => u.username === datos.username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    this.exigirIdentidadLibre(datos);
    this.usuarios = restantes;
    const id = randomUUID();
    this.usuarios.push({
      id,
      email: datos.email,
      password_hash: null,
      username: datos.username,
      email_verified_at: new Date(),
      role: 'user',
      is_active: true,
      token_version: 1,
    });
    this.identidades.push({
      user_id: id,
      provider: datos.provider,
      provider_user_id: datos.provider_user_id,
      email: datos.email,
    });
    return id;
  }

  private exigirIdentidadLibre(datos: {
    provider: OAuthProvider;
    provider_user_id: string;
  }) {
    if (
      this.identidades.some(
        (i) =>
          i.provider === datos.provider &&
          i.provider_user_id === datos.provider_user_id,
      )
    ) {
      throw new ConflictException(IDENTIDAD_EN_OTRA_CUENTA);
    }
  }
}

/** Suma valores con vencimiento y los scripts de lectura del flujo OAuth. */
export class RedisOAuthEnMemoria extends RedisEnMemoria {
  valores = new Map<string, { valor: string; segundos: number }>();

  async guardarConVencimiento(clave: string, valor: string, segundos: number) {
    if (this.caido) return fallo();
    await super.guardarConVencimiento(clave, valor, segundos);
    this.valores.set(clave, { valor, segundos });
  }

  async evaluar(
    script: string,
    claves: string[],
    argumentos: string[],
  ): Promise<unknown> {
    if (this.caido) return fallo();
    if (script === SCRIPT_LEER || script === SCRIPT_TOMAR) {
      const actual = this.valores.get(claves[0]);
      if (script === SCRIPT_TOMAR) this.valores.delete(claves[0]);
      return actual?.valor ?? null;
    }
    return super.evaluar(script, claves, argumentos);
  }

  /** Valor guardado y parseado, o undefined. */
  leer(clave: string): Record<string, unknown> | undefined {
    const actual = this.valores.get(clave);
    return actual ? JSON.parse(actual.valor) : undefined;
  }
}

export const TOKEN_PROVEEDOR = 'token-del-proveedor-secreto';

/** Reemplaza `OAuthHttpClient`: sin red. */
export class ProveedorFalso {
  formularios: { url: string; campos: Record<string, string> }[] = [];
  lecturas: { url: string; token: string }[] = [];
  respuestaToken: unknown = {
    access_token: TOKEN_PROVEEDOR,
    token_type: 'Bearer',
    refresh_token: 'refresh-secreto',
    id_token: 'id-token-secreto',
  };
  identidad: unknown = {
    sub: 'google-123',
    email: 'Nuevo@Ejemplo.com',
    email_verified: true,
  };
  fallaToken?: ErrorProveedor;
  fallaIdentidad?: ErrorProveedor;

  async enviarFormulario(url: string, campos: Record<string, string>) {
    this.formularios.push({ url, campos: { ...campos } });
    if (this.fallaToken) throw this.fallaToken;
    return this.respuestaToken;
  }

  async leerJson(url: string, token: string) {
    this.lecturas.push({ url, token });
    if (this.fallaIdentidad) throw this.fallaIdentidad;
    return this.identidad;
  }
}
