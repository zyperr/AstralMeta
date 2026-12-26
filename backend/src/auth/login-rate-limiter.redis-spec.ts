/**
 * Corre el script Lua del limitador contra un Redis real (`pnpm test:redis`).
 * Usa solo claves con un prefijo propio y las borra al terminar.
 */
import { createHash, randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { createClient } from 'redis';
import type { RedisService } from '../redis/redis.service.js';
import {
  LoginRateLimiterService,
  SCRIPT_LIMITE_LOGIN,
} from './login-rate-limiter.service.js';
import {
  calcularEspera,
  VENCIMIENTO_SEGUNDOS,
  VENTANA_MS,
} from './login-rate-memory.js';

const LLAMADA_TIME = "redis.call('TIME')";
const PREFIJO_ARCHIVO = `test:limite-login:${randomUUID()}:`;
const CANTIDAD_CLIENTES = 4;

const IP = '1.1.1.1';
const EMAIL = 'ana@ejemplo.com';

// Hora fija de las pruebas: 20 segundos dentro de una ventana.
const VENTANA = 1_000;
const AHORA_MS = VENTANA * VENTANA_MS + 20_000;

const claveIp = `rl:login:ip:${IP}:${VENTANA}`;

function hashDe(email: string): string {
  return createHash('sha256').update(email).digest('hex').slice(0, 32);
}

function clavePar(email: string): string {
  return `rl:login:pair:${IP}:${hashDe(email)}:${VENTANA}`;
}

/** Cambia solo la llamada a TIME por una hora fija con la misma forma. */
function conHora(script: string, ms: number): string {
  const partes = script.split(LLAMADA_TIME);
  if (partes.length !== 2) {
    throw new Error(
      `El script debe tener una sola llamada ${LLAMADA_TIME} y tiene ${partes.length - 1}`,
    );
  }
  const segundos = Math.floor(ms / 1000);
  const microsegundos = (ms % 1000) * 1000;
  const resultado = partes.join(`{ '${segundos}', '${microsegundos}' }`);
  if (resultado.includes(LLAMADA_TIME)) {
    throw new Error(`Quedó una llamada ${LLAMADA_TIME} sin reemplazar`);
  }
  return resultado;
}

function crearCliente() {
  const cliente = createClient({
    url: process.env.REDIS_TEST_URL?.trim(),
    // Sin reintentos: si Redis no responde, las pruebas fallan enseguida.
    socket: { connectTimeout: 2000, reconnectStrategy: false },
  });
  // Sin un listener de 'error' el proceso se cae; el fallo llega por cada comando.
  cliente.on('error', () => {});
  return cliente;
}

let clientes: ReturnType<typeof crearCliente>[] = [];
let prefijo: string;
let ahoraMs: number | null;
let errorRedis: unknown;
let llamadas: number;
let limitador: LoginRateLimiterService;
let aviso: ReturnType<typeof vi.spyOn>;

beforeAll(async () => {
  try {
    clientes = Array.from({ length: CANTIDAD_CLIENTES }, crearCliente);
    await Promise.all(clientes.map((cliente) => cliente.connect()));
  } catch (error) {
    // No se adjunta el error original: puede incluir la URL.
    const { code, name } = error as { code?: string; name?: string };
    throw new Error(
      `No se pudo conectar con el Redis de REDIS_TEST_URL (${code ?? name})`,
    );
  }
});

afterAll(async () => {
  const [cliente] = clientes;
  if (cliente?.isReady) {
    for await (const claves of cliente.scanIterator({
      MATCH: `${PREFIJO_ARCHIVO}*`,
    })) {
      if (claves.length > 0) await cliente.del(claves);
    }
  }
  await Promise.all(
    clientes.filter(({ isOpen }) => isOpen).map((abierto) => abierto.close()),
  );
});

beforeEach(() => {
  prefijo = `${PREFIJO_ARCHIVO}${randomUUID()}:`;
  ahoraMs = AHORA_MS;
  errorRedis = undefined;
  llamadas = 0;
  aviso = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  limitador = new LoginRateLimiterService({
    evaluar,
  } as unknown as RedisService);
});

// El servicio pasa a la memoria en silencio si Redis falla o responde mal. Sin
// esta comprobación las pruebas podrían pasar sin haber probado el script.
afterEach(() => {
  const avisos = aviso.mock.calls.length;
  vi.restoreAllMocks();
  if (errorRedis) throw errorRedis;
  expect(avisos, 'el limitador pasó a la memoria').toBe(0);
});

/** Ocupa el lugar de `RedisService.evaluar`, repartiendo entre los clientes. */
async function evaluar(
  script: string,
  claves: string[],
  argumentos: string[],
): Promise<unknown> {
  const cliente = clientes[llamadas++ % clientes.length];
  try {
    return await cliente.eval(
      ahoraMs === null ? script : conHora(script, ahoraMs),
      { keys: claves.map((clave) => prefijo + clave), arguments: argumentos },
    );
  } catch (error) {
    errorRedis = error;
    throw error;
  }
}

async function clavesGuardadas(): Promise<string[]> {
  const encontradas = new Set<string>();
  for await (const claves of clientes[0].scanIterator({
    MATCH: `${prefijo}*`,
  })) {
    claves.forEach((clave) => encontradas.add(clave));
  }
  return [...encontradas];
}

/** Contadores de la prueba en curso, sin el prefijo. */
async function contadores(): Promise<Record<string, string | null>> {
  const resultado: Record<string, string | null> = {};
  for (const clave of await clavesGuardadas()) {
    resultado[clave.slice(prefijo.length)] = await clientes[0].get(clave);
  }
  return resultado;
}

async function vencimientos(): Promise<number[]> {
  const claves = await clavesGuardadas();
  return Promise.all(claves.map((clave) => clientes[0].ttl(clave)));
}

async function consumirVeces(veces: number, email: string) {
  const resultados: boolean[] = [];
  for (let i = 0; i < veces; i++) {
    resultados.push((await limitador.consumir(IP, email)).permitido);
  }
  return resultados;
}

async function consumirEmailsDistintos(veces: number) {
  const resultados: boolean[] = [];
  for (let i = 0; i < veces; i++) {
    const { permitido } = await limitador.consumir(IP, `u${i}@ejemplo.com`);
    resultados.push(permitido);
  }
  return resultados;
}

describe('script Lua del límite de login: límites', () => {
  it('permite 5 intentos por IP y email y bloquea el sexto', async () => {
    expect(await consumirVeces(5, EMAIL)).toEqual(Array(5).fill(true));

    const sexto = await limitador.consumir(IP, EMAIL);

    expect(sexto.permitido).toBe(false);
    expect(await contadores()).toEqual({
      [claveIp]: '5',
      [clavePar(EMAIL)]: '5',
    });
  });

  it('permite 25 intentos por IP con emails distintos y bloquea el 26', async () => {
    const resultados = await consumirEmailsDistintos(26);

    expect(resultados).toEqual([...Array(25).fill(true), false]);
    expect((await contadores())[claveIp]).toBe('25');
  });

  it('un bloqueo por par no suma a la IP ni al par', async () => {
    await consumirVeces(5, EMAIL);
    const antes = await contadores();

    expect((await limitador.consumir(IP, EMAIL)).permitido).toBe(false);

    expect(await contadores()).toEqual(antes);
  });

  it('un bloqueo por IP no suma nada ni crea la clave del par', async () => {
    await consumirEmailsDistintos(25);
    const antes = await contadores();

    expect((await limitador.consumir(IP, EMAIL)).permitido).toBe(false);

    const despues = await contadores();
    expect(despues).toEqual(antes);
    expect(despues).not.toHaveProperty([clavePar(EMAIL)]);
  });
});

describe('script Lua del límite de login: vencimiento', () => {
  it.each([1, 4])(
    'cada contador vence en 125 segundos o menos tras %i intento(s)',
    async (intentos) => {
      await consumirVeces(intentos, EMAIL);

      const segundos = await vencimientos();

      expect(segundos).toHaveLength(2);
      for (const ttl of segundos) {
        expect(ttl).toBeGreaterThan(0);
        expect(ttl).toBeLessThanOrEqual(VENCIMIENTO_SEGUNDOS);
      }
    },
  );
});

describe('script Lua del límite de login: concurrencia', () => {
  it('deja pasar exactamente 5 intentos simultáneos del mismo par', async () => {
    const resultados = await Promise.all(
      Array.from({ length: 60 }, () => limitador.consumir(IP, EMAIL)),
    );

    expect(resultados.filter(({ permitido }) => permitido)).toHaveLength(5);
    expect(await contadores()).toEqual({
      [claveIp]: '5',
      [clavePar(EMAIL)]: '5',
    });
  });

  it('deja pasar exactamente 25 intentos simultáneos de la misma IP', async () => {
    const resultados = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        limitador.consumir(IP, `u${i}@ejemplo.com`),
      ),
    );

    expect(resultados.filter(({ permitido }) => permitido)).toHaveLength(25);
    const { [claveIp]: porIp, ...porPar } = await contadores();
    expect(porIp).toBe('25');
    expect(Object.values(porPar)).toEqual(Array(25).fill('1'));
  });
});

describe('script Lua del límite de login: mismo cálculo que calcularEspera', () => {
  async function comprobar(
    anterior: number,
    actual: number,
    transcurridoMs: number,
    limite: number,
    espera: number | null,
  ) {
    const base = `${prefijo}tabla`;
    if (anterior > 0) {
      await clientes[0].set(`${base}:${VENTANA - 1}`, String(anterior));
    }
    if (actual > 0) {
      await clientes[0].set(`${base}:${VENTANA}`, String(actual));
    }

    const respuesta = await clientes[0].eval(
      conHora(SCRIPT_LIMITE_LOGIN, VENTANA * VENTANA_MS + transcurridoMs),
      {
        keys: [base],
        arguments: [VENTANA_MS, VENCIMIENTO_SEGUNDOS, limite].map(String),
      },
    );

    expect(respuesta).toEqual(espera === null ? [1, 0] : [0, espera]);
    // Solo un intento permitido suma a la ventana actual.
    const sumados = espera === null ? 1 : 0;
    expect(Number(await clientes[0].get(`${base}:${VENTANA}`))).toBe(
      actual + sumados,
    );
  }

  it.each([
    [4, 2, 20_000, 5, 10],
    [0, 5, 20_000, 5, 52],
  ])(
    'anterior=%i, actual=%i, t=%i ms, límite=%i: espera %i s',
    async (anterior, actual, transcurridoMs, limite, espera) => {
      expect(calcularEspera(anterior, actual, transcurridoMs, limite)).toBe(
        espera,
      );
      await comprobar(anterior, actual, transcurridoMs, limite, espera);
    },
  );

  it.each([
    // Sin historial.
    [0, 0, 0, 5],
    // Bordes del transcurrido.
    [5, 0, 0, 5],
    [5, 0, 1, 5],
    [5, 0, 59_999, 5],
    [4, 4, 1, 5],
    [4, 4, 59_999, 5],
    // Justo en el límite (entra) y un milisegundo antes (no entra).
    [0, 4, 20_000, 5],
    [4, 2, 30_000, 5],
    [4, 2, 29_999, 5],
    // Actual en el límite o por encima.
    [0, 5, 0, 5],
    [0, 7, 20_000, 5],
    [3, 9, 59_999, 5],
    // Límite por IP.
    [0, 24, 20_000, 25],
    [0, 25, 20_000, 25],
    [25, 0, 0, 25],
    [40, 3, 15_000, 25],
    // Divisiones que no dan enteras.
    [7, 1, 12_345, 5],
    [3, 3, 33_333, 5],
    [0, 7, 41_017, 5],
    [13, 17, 7_777, 25],
    [0, 31, 1, 25],
  ])(
    'anterior=%i, actual=%i, t=%i ms, límite=%i',
    async (anterior, actual, transcurridoMs, limite) => {
      await comprobar(
        anterior,
        actual,
        transcurridoMs,
        limite,
        calcularEspera(anterior, actual, transcurridoMs, limite),
      );
    },
  );
});

describe('script Lua del límite de login: sin modificar', () => {
  async function ventanaDeRedis(): Promise<number> {
    const [segundos, microsegundos] = await clientes[0].time();
    const ms =
      Number(segundos) * 1000 + Math.floor(Number(microsegundos) / 1000);
    return Math.floor(ms / VENTANA_MS);
  }

  it('toma la hora de Redis para elegir la ventana', async () => {
    ahoraMs = null;
    const antes = await ventanaDeRedis();

    const resultado = await limitador.consumir(IP, EMAIL);

    const despues = await ventanaDeRedis();
    expect(resultado).toEqual({ permitido: true, esperaSegundos: 0 });
    const claves = Object.keys(await contadores());
    expect(claves).toHaveLength(2);
    const claveDeIp = claves.find((clave) => clave.startsWith('rl:login:ip:'));
    // La ventana puede cambiar entre las dos lecturas de la hora.
    expect([antes, despues]).toContain(Number(claveDeIp?.split(':').at(-1)));
  });
});
