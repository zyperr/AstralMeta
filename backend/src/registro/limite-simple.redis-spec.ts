/**
 * Corre los scripts Lua de `LimiteSimpleService` contra un Redis real
 * (`pnpm test:redis`). Usa solo claves con un prefijo propio y las borra al terminar.
 */
import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import type { RedisService } from '../redis/redis.service.js';
import {
  LimiteSimpleService,
  type ReglaLimite,
} from './limite-simple.service.js';

const PREFIJO_ARCHIVO = `test:limite-simple:${randomUUID()}:`;
const CANTIDAD_CLIENTES = 4;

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
let llamadas: number;
let limites: LimiteSimpleService;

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
  llamadas = 0;
  limites = new LimiteSimpleService({
    // Reparte entre varios clientes, como varios procesos del backend.
    evaluar: (script: string, claves: string[], argumentos: string[]) =>
      clientes[llamadas++ % clientes.length].eval(script, {
        keys: claves.map((clave) => prefijo + clave),
        arguments: argumentos,
      }),
  } as unknown as RedisService);
});

const leer = async (clave: string) => {
  const valor = await clientes[0].get(prefijo + clave);
  return valor === null ? null : Number(valor);
};
const ttl = (clave: string) => clientes[0].ttl(prefijo + clave);

const reglas: ReglaLimite[] = [
  { clave: 'minuto', limite: 1, ventanaSegundos: 60 },
  { clave: 'hora', limite: 5, ventanaSegundos: 3600 },
];

describe('LimiteSimpleService contra Redis real (W2)', () => {
  it('reservar suma en todas las reglas y fija el vencimiento al crear', async () => {
    await expect(limites.reservar(reglas)).resolves.toBe(0);

    expect(await leer('minuto')).toBe(1);
    expect(await leer('hora')).toBe(1);
    expect(await ttl('minuto')).toBeGreaterThan(55);
    expect(await ttl('minuto')).toBeLessThanOrEqual(60);
    expect(await ttl('hora')).toBeGreaterThan(3595);
  });

  it('si una regla no permite, devuelve la espera y no suma en ninguna', async () => {
    await limites.reservar(reglas);

    const espera = await limites.reservar(reglas);

    expect(espera).toBeGreaterThan(55);
    expect(espera).toBeLessThanOrEqual(60);
    expect(await leer('minuto')).toBe(1);
    expect(await leer('hora')).toBe(1);
  });

  it('N reservas en paralelo desde varios clientes dejan pasar exactamente el límite', async () => {
    const regla = [{ clave: 'paralelo', limite: 5, ventanaSegundos: 3600 }];

    const esperas = await Promise.all(
      Array.from({ length: 40 }, () => limites.reservar(regla)),
    );

    expect(esperas.filter((espera) => espera === 0)).toHaveLength(5);
    expect(await leer('paralelo')).toBe(5);
  });

  it('liberar devuelve el cupo, borra la clave en cero y nunca baja de cero', async () => {
    await limites.reservar(reglas);
    await limites.reservar([reglas[1]]);

    await limites.liberar(reglas);

    expect(await leer('minuto')).toBeNull();
    expect(await leer('hora')).toBe(1);
    expect(await ttl('hora')).toBeGreaterThan(3595);
    await limites.liberar(reglas);
    await limites.liberar(reglas);
    expect(await leer('minuto')).toBeNull();
    expect(await leer('hora')).toBeNull();
    await expect(limites.reservar(reglas)).resolves.toBe(0);
  });

  it('consultar y sumar siguen funcionando junto a reservar', async () => {
    await limites.sumar(reglas);

    await expect(limites.consultar(reglas)).resolves.toBeGreaterThan(0);
    await expect(limites.reservar(reglas)).resolves.toBeGreaterThan(0);
    expect(await leer('minuto')).toBe(1);
  });
});
