import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';
import {
  LoginRateMemory,
  VENCIMIENTO_SEGUNDOS,
  VENTANA_MS,
  type LimiteLogin,
  type ResultadoLimite,
} from './login-rate-memory.js';

const LIMITE_IP = 25;
const LIMITE_PAR = 5;

/**
 * Atómico: evalúa todas las claves (primero la IP) y solo suma si todas pasan.
 * KEYS: claves base. ARGV: ventana en ms, vencimiento y un límite por clave.
 * El cálculo es el mismo que `calcularEspera`: hay que cambiarlos juntos.
 */
export const SCRIPT_LIMITE_LOGIN = `
local ahora = redis.call('TIME')
local ahoraMs = tonumber(ahora[1]) * 1000 + math.floor(tonumber(ahora[2]) / 1000)
local ventanaMs = tonumber(ARGV[1])
local vencimiento = tonumber(ARGV[2])
local ventana = math.floor(ahoraMs / ventanaMs)
local restanteMs = ventanaMs - ahoraMs % ventanaMs

for i, base in ipairs(KEYS) do
  local limite = tonumber(ARGV[i + 2])
  local anterior = tonumber(redis.call('GET', base .. ':' .. (ventana - 1)) or '0')
  local actual = tonumber(redis.call('GET', base .. ':' .. ventana) or '0')
  if anterior * restanteMs + (actual + 1) * ventanaMs > limite * ventanaMs then
    local libres = limite - 1 - actual
    local esperaMs
    if libres >= 0 then
      esperaMs = restanteMs - math.floor(libres * ventanaMs / anterior)
    else
      esperaMs = restanteMs + ventanaMs - math.floor((limite - 1) * ventanaMs / actual)
    end
    return { 0, math.max(1, math.ceil(esperaMs / 1000)) }
  end
end

for _, base in ipairs(KEYS) do
  local clave = base .. ':' .. ventana
  redis.call('INCR', clave)
  if redis.call('TTL', clave) < 0 then
    redis.call('EXPIRE', clave, vencimiento)
  end
end
return { 1, 0 }
`;

function leerRespuesta(respuesta: unknown): ResultadoLimite | null {
  if (!Array.isArray(respuesta) || respuesta.length !== 2) return null;
  const [permitido, espera] = respuesta as unknown[];
  if (permitido !== 0 && permitido !== 1) return null;
  if (typeof espera !== 'number' || !Number.isInteger(espera) || espera < 0) {
    return null;
  }
  return { permitido: permitido === 1, esperaSegundos: espera };
}

@Injectable()
export class LoginRateLimiterService {
  private readonly logger = new Logger(LoginRateLimiterService.name);
  private readonly respaldo = new LoginRateMemory();
  private usandoRespaldo = false;

  constructor(private readonly redis: RedisService) {}

  async consumir(ip: string, email: unknown): Promise<ResultadoLimite> {
    const limites: LimiteLogin[] = [
      { clave: `rl:login:ip:${ip}`, limite: LIMITE_IP },
    ];
    const normalizado = typeof email === 'string' ? normalizeEmail(email) : '';
    if (normalizado) {
      const hash = createHash('sha256')
        .update(normalizado)
        .digest('hex')
        .slice(0, 32);
      limites.push({
        clave: `rl:login:pair:${ip}:${hash}`,
        limite: LIMITE_PAR,
      });
    }

    const resultado = await this.consultarRedis(limites);
    this.registrarOrigen(resultado === null);
    return resultado ?? this.respaldo.consumir(limites);
  }

  private async consultarRedis(
    limites: LimiteLogin[],
  ): Promise<ResultadoLimite | null> {
    try {
      const respuesta = await this.redis.evaluar(
        SCRIPT_LIMITE_LOGIN,
        limites.map(({ clave }) => clave),
        [
          VENTANA_MS,
          VENCIMIENTO_SEGUNDOS,
          ...limites.map(({ limite }) => limite),
        ].map(String),
      );
      return leerRespuesta(respuesta);
    } catch {
      return null;
    }
  }

  private registrarOrigen(usarRespaldo: boolean): void {
    if (usarRespaldo === this.usandoRespaldo) return;
    this.usandoRespaldo = usarRespaldo;
    if (usarRespaldo) {
      this.logger.warn(
        'El límite de intentos de login pasa a la memoria: Redis no responde correctamente',
      );
    } else {
      this.logger.log('El límite de intentos de login vuelve a usar Redis');
    }
  }
}
