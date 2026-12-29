import { Injectable } from '@nestjs/common';
import { consultarDependencia } from '../auth/dependencia.js';
import { RedisService } from '../redis/redis.service.js';

/** Lee sin borrar. */
export const SCRIPT_LEER = `return redis.call('GET', KEYS[1])`;

/** Lee y borra en un paso: el valor sirve una sola vez (R15). */
export const SCRIPT_TOMAR = `
local valor = redis.call('GET', KEYS[1])
if valor then redis.call('DEL', KEYS[1]) end
return valor
`;

const comoJson = (valor: unknown): unknown => {
  if (typeof valor !== 'string') return null;
  try {
    return JSON.parse(valor) as unknown;
  } catch {
    return null;
  }
};

/**
 * State del flujo y registros pendientes en Redis, con vencimiento. Sin Redis
 * responde 503. Nunca guarda tokens ni códigos del proveedor (R18).
 */
@Injectable()
export class OAuthEstadoService {
  constructor(private readonly redis: RedisService) {}

  async guardar(clave: string, datos: object, segundos: number): Promise<void> {
    await consultarDependencia(() =>
      this.redis.guardarConVencimiento(clave, JSON.stringify(datos), segundos),
    );
  }

  /** El valor parseado sin borrarlo, o `null`. */
  async leer(clave: string): Promise<unknown> {
    return comoJson(
      await consultarDependencia(() =>
        this.redis.evaluar(SCRIPT_LEER, [clave], []),
      ),
    );
  }

  /** El valor parseado, borrándolo; `null` si no estaba o ya se usó. */
  async tomar(clave: string): Promise<unknown> {
    return comoJson(
      await consultarDependencia(() =>
        this.redis.evaluar(SCRIPT_TOMAR, [clave], []),
      ),
    );
  }
}
