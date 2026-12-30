import { Injectable } from '@nestjs/common';
import { consultarDependencia } from '../auth/dependencia.js';
import { RedisService } from '../redis/redis.service.js';

/** Como mucho `limite` usos por ventana fija de `ventanaSegundos`. */
export type ReglaLimite = {
  clave: string;
  limite: number;
  ventanaSegundos: number;
};

/**
 * Solo lee. KEYS: claves. ARGV: límite y ventana de cada clave, en pares.
 * Devuelve los segundos de espera de la regla más restrictiva (0 = permitido).
 */
export const SCRIPT_CONSULTAR_LIMITE = `
local espera = 0
for i, clave in ipairs(KEYS) do
  local limite = tonumber(ARGV[2 * i - 1])
  local ventana = tonumber(ARGV[2 * i])
  local actual = tonumber(redis.call('GET', clave) or '0')
  if actual >= limite then
    local ttl = redis.call('TTL', clave)
    if ttl < 1 then ttl = ventana end
    if ttl > espera then espera = ttl end
  end
end
return espera
`;

/** KEYS: claves. ARGV: ventana de cada clave. El vencimiento se fija al crearla. */
export const SCRIPT_SUMAR_LIMITE = `
for i, clave in ipairs(KEYS) do
  local actual = redis.call('INCR', clave)
  if actual == 1 or redis.call('TTL', clave) < 0 then
    redis.call('EXPIRE', clave, tonumber(ARGV[i]))
  end
end
return 1
`;

/**
 * Comprueba y suma en un solo paso (W2): si todas las reglas permiten un uso
 * más, suma 1 en cada una (fija el vencimiento al crearla) y devuelve 0; si no,
 * devuelve la espera de la más restrictiva sin sumar nada. KEYS: claves. ARGV:
 * límite y ventana de cada clave, en pares.
 */
export const SCRIPT_RESERVAR_LIMITE = `
local espera = 0
for i, clave in ipairs(KEYS) do
  local limite = tonumber(ARGV[2 * i - 1])
  local ventana = tonumber(ARGV[2 * i])
  local actual = tonumber(redis.call('GET', clave) or '0')
  if actual >= limite then
    local ttl = redis.call('TTL', clave)
    if ttl < 1 then ttl = ventana end
    if ttl > espera then espera = ttl end
  end
end
if espera > 0 then return espera end
for i, clave in ipairs(KEYS) do
  local actual = redis.call('INCR', clave)
  if actual == 1 or redis.call('TTL', clave) < 0 then
    redis.call('EXPIRE', clave, tonumber(ARGV[2 * i]))
  end
end
return 0
`;

/**
 * Devuelve un uso reservado: resta 1 sin bajar de 0 y borra la clave al llegar
 * a 0. Una clave vencida no se toca. KEYS: claves.
 */
export const SCRIPT_LIBERAR_LIMITE = `
for _, clave in ipairs(KEYS) do
  local actual = tonumber(redis.call('GET', clave) or '0')
  if actual <= 1 then
    redis.call('DEL', clave)
  else
    redis.call('DECR', clave)
  end
end
return 1
`;

/**
 * Límites de ventana fija en Redis. `reservar` comprueba y suma de forma
 * atómica (W2); `liberar` devuelve el uso si el email no salió (R36).
 * `consultar` y `sumar` quedan para los contadores que solo suman rechazos.
 * Sin Redis responde 503.
 */
@Injectable()
export class LimiteSimpleService {
  constructor(private readonly redis: RedisService) {}

  /** Segundos de espera; 0 si todas las reglas permiten un uso más. */
  consultar(reglas: ReglaLimite[]): Promise<number> {
    return this.espera(SCRIPT_CONSULTAR_LIMITE, reglas);
  }

  /**
   * Reserva un uso en todas las reglas si todas lo permiten (devuelve 0); si
   * no, devuelve los segundos de espera y no suma nada.
   */
  reservar(reglas: ReglaLimite[]): Promise<number> {
    return this.espera(SCRIPT_RESERVAR_LIMITE, reglas);
  }

  /** Devuelve un uso reservado, sin bajar de 0. */
  async liberar(reglas: ReglaLimite[]): Promise<void> {
    await consultarDependencia(() =>
      this.redis.evaluar(
        SCRIPT_LIBERAR_LIMITE,
        reglas.map(({ clave }) => clave),
        [],
      ),
    );
  }

  async sumar(reglas: ReglaLimite[]): Promise<void> {
    await consultarDependencia(() =>
      this.redis.evaluar(
        SCRIPT_SUMAR_LIMITE,
        reglas.map(({ clave }) => clave),
        reglas.map(({ ventanaSegundos }) => String(ventanaSegundos)),
      ),
    );
  }

  private espera(script: string, reglas: ReglaLimite[]): Promise<number> {
    return consultarDependencia(async () => {
      const espera = await this.redis.evaluar(
        script,
        reglas.map(({ clave }) => clave),
        reglas.flatMap(({ limite, ventanaSegundos }) => [
          String(limite),
          String(ventanaSegundos),
        ]),
      );
      if (!Number.isSafeInteger(espera) || (espera as number) < 0) {
        throw new Error('Respuesta inesperada del límite');
      }
      return espera as number;
    });
  }
}
