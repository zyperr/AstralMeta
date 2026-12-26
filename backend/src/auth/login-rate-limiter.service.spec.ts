import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  RedisNoDisponibleError,
  type RedisService,
} from '../redis/redis.service.js';
import {
  LoginRateLimiterService,
  SCRIPT_LIMITE_LOGIN,
} from './login-rate-limiter.service.js';

const EMAIL = 'ana@ejemplo.com';
const HASH = createHash('sha256').update(EMAIL).digest('hex').slice(0, 32);

let evaluar: ReturnType<typeof vi.fn>;
let limitador: LoginRateLimiterService;
let warn: ReturnType<typeof vi.spyOn>;
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(60_000 * 1_000);
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  // Sin Redis: estas pruebas ejercitan el respaldo en memoria.
  evaluar = vi.fn().mockRejectedValue(new RedisNoDisponibleError());
  limitador = new LoginRateLimiterService({
    evaluar,
  } as unknown as RedisService);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function consumirVeces(veces: number, ip: string, email: unknown) {
  const resultados: boolean[] = [];
  for (let i = 0; i < veces; i++) {
    resultados.push((await limitador.consumir(ip, email)).permitido);
  }
  return resultados;
}

async function consumirEmailsDistintos(veces: number, ip: string) {
  const resultados: boolean[] = [];
  for (let i = 0; i < veces; i++) {
    const { permitido } = await limitador.consumir(ip, `u${i}@ejemplo.com`);
    resultados.push(permitido);
  }
  return resultados;
}

describe('LoginRateLimiterService: límites', () => {
  it('permite el quinto intento y bloquea el sexto', async () => {
    expect(await consumirVeces(5, '1.1.1.1', EMAIL)).not.toContain(false);
    await expect(limitador.consumir('1.1.1.1', EMAIL)).resolves.toEqual({
      permitido: false,
      esperaSegundos: 72,
    });
  });

  it('permite el mismo email desde otra IP', async () => {
    await consumirVeces(6, '1.1.1.1', EMAIL);

    expect((await limitador.consumir('2.2.2.2', EMAIL)).permitido).toBe(true);
  });

  it('trata mayúsculas y espacios como el mismo email', async () => {
    await consumirVeces(5, '1.1.1.1', EMAIL);

    const resultado = await limitador.consumir(
      '1.1.1.1',
      '  ANA@Ejemplo.COM \n',
    );

    expect(resultado.permitido).toBe(false);
  });

  it('bloquea por IP el intento 26 con emails distintos', async () => {
    const resultados = await consumirEmailsDistintos(26, '1.1.1.1');

    expect(resultados.slice(0, 25)).not.toContain(false);
    expect(resultados[25]).toBe(false);
  });

  it('un bloqueo por par no suma a la IP', async () => {
    await consumirVeces(30, '1.1.1.1', EMAIL);

    const resultados = await consumirEmailsDistintos(21, '1.1.1.1');

    expect(resultados.slice(0, 20)).not.toContain(false);
    expect(resultados[20]).toBe(false);
  });

  it.each([undefined, null, 42, ['a@b.com'], '', '   '])(
    'sin email utilizable solo evalúa la IP (%j)',
    async (email) => {
      const resultados = await consumirVeces(26, '1.1.1.1', email);

      expect(evaluar.mock.calls[0][1]).toEqual(['rl:login:ip:1.1.1.1']);
      expect(resultados.slice(0, 25)).not.toContain(false);
      expect(resultados[25]).toBe(false);
    },
  );
});

describe('LoginRateLimiterService: Redis', () => {
  it('envía las claves y los límites sin el email en claro', async () => {
    evaluar.mockResolvedValue([1, 0]);

    await limitador.consumir('1.1.1.1', ' Ana@Ejemplo.com ');

    expect(evaluar).toHaveBeenCalledWith(
      SCRIPT_LIMITE_LOGIN,
      ['rl:login:ip:1.1.1.1', `rl:login:pair:1.1.1.1:${HASH}`],
      ['60000', '125', '25', '5'],
    );
    expect(JSON.stringify(evaluar.mock.calls)).not.toContain(EMAIL);
    expect(SCRIPT_LIMITE_LOGIN).toContain("redis.call('TIME')");
  });

  it('devuelve lo que decide el script', async () => {
    evaluar.mockResolvedValue([0, 17]);

    await expect(limitador.consumir('1.1.1.1', EMAIL)).resolves.toEqual({
      permitido: false,
      esperaSegundos: 17,
    });
  });

  it.each([null, 'OK', [], [1], [2, 0], ['1', '0'], [0, -1]])(
    'usa el respaldo si la respuesta tiene una forma inesperada (%j)',
    async (respuesta) => {
      evaluar.mockResolvedValue(respuesta);

      expect(await consumirVeces(6, '1.1.1.1', EMAIL)).toEqual([
        true,
        true,
        true,
        true,
        true,
        false,
      ]);
    },
  );

  it('avisa una sola vez al pasar al respaldo y al volver', async () => {
    await consumirVeces(3, '1.1.1.1', EMAIL);
    expect(warn).toHaveBeenCalledOnce();
    expect(log).not.toHaveBeenCalled();

    evaluar.mockResolvedValue([1, 0]);
    await consumirVeces(3, '1.1.1.1', EMAIL);

    expect(warn).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify([warn.mock.calls, log.mock.calls])).not.toMatch(
      /1\.1\.1\.1|ana@/,
    );
  });
});
