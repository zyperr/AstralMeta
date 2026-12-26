import { EventEmitter } from 'node:events';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { RedisNoDisponibleError, RedisService } from './redis.service.js';

vi.mock('redis', () => ({ createClient: vi.fn() }));

class ClienteFalso extends EventEmitter {
  isReady = true;
  connect = vi.fn(() => Promise.resolve());
  eval = vi.fn((): Promise<unknown> => Promise.resolve([1, 0]));
  set = vi.fn((): Promise<unknown> => Promise.resolve('OK'));
  exists = vi.fn((): Promise<number> => Promise.resolve(1));
  close = vi.fn(() => Promise.resolve());
  destroy = vi.fn();
}

let cliente: ClienteFalso;
let warn: ReturnType<typeof vi.spyOn>;
let log: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

function crearServicio(env: Record<string, string | undefined> = {}) {
  const config = {
    get: vi.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new RedisService(config);
}

function opciones() {
  return vi.mocked(createClient).mock.calls[0][0] as unknown as {
    url: string;
    disableOfflineQueue: boolean;
    commandsQueueMaxLength: number;
    commandOptions: unknown;
    socket: {
      connectTimeout: number;
      reconnectStrategy: (intentos: number) => unknown;
    };
  };
}

function registrado() {
  return JSON.stringify([
    ...warn.mock.calls,
    ...log.mock.calls,
    ...error.mock.calls,
  ]);
}

beforeEach(() => {
  cliente = new ClienteFalso();
  vi.mocked(createClient).mockReset();
  vi.mocked(createClient).mockReturnValue(cliente as never);
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('RedisService: configuración del cliente', () => {
  it('usa REDIS_URL sin espacios externos', () => {
    crearServicio({ REDIS_URL: '  redis://otro:6390 \n' });

    expect(opciones().url).toBe('redis://otro:6390');
  });

  it.each([
    [{ REDIS_PORT: '6400' }, 'redis://127.0.0.1:6400'],
    [{ REDIS_URL: '   ', REDIS_PORT: '' }, 'redis://127.0.0.1:6379'],
    [{}, 'redis://127.0.0.1:6379'],
  ])('sin REDIS_URL usa la dirección local (%j)', (env, url) => {
    crearServicio(env);

    expect(opciones().url).toBe(url);
  });

  it('limita la cola y el tiempo de espera de cada comando', () => {
    crearServicio();

    expect(opciones()).toMatchObject({
      disableOfflineQueue: true,
      commandsQueueMaxLength: 1000,
      commandOptions: { timeout: 500, rejectInFlight: true },
      socket: { connectTimeout: 2000 },
    });
  });

  it('nunca deja de reintentar y espera como máximo 3 segundos', () => {
    crearServicio();
    const { reconnectStrategy } = opciones().socket;

    for (const aleatorio of [0, 0.999999]) {
      vi.spyOn(Math, 'random').mockReturnValue(aleatorio);
      const esperas = [0, 1, 2, 3, 20, 5000].map(
        (intentos) => reconnectStrategy(intentos) as number,
      );
      expect(esperas[0]).toBeLessThan(esperas[3]);
      for (const espera of esperas) {
        expect(espera).toBeGreaterThan(0);
        expect(espera).toBeLessThanOrEqual(3000);
      }
    }
  });
});

describe('RedisService: conexión y logs', () => {
  it('arranca sin esperar la conexión', () => {
    cliente.connect.mockReturnValue(new Promise(() => {}));
    const servicio = crearServicio();

    expect(servicio.onModuleInit()).toBeUndefined();
    expect(cliente.connect).toHaveBeenCalledOnce();
  });

  it('tolera que la conexión inicial falle', async () => {
    cliente.connect.mockRejectedValue(new Error('sin conexión'));
    const servicio = crearServicio();

    servicio.onModuleInit();
    await Promise.resolve();

    expect(warn).toHaveBeenCalledOnce();
  });

  it('registra solo los cambios de estado, sin datos de conexión', () => {
    const servicio = crearServicio({
      REDIS_URL: 'redis://usuario:secreto@host-privado:6379',
    });
    servicio.onModuleInit();
    cliente.emit('ready');
    expect(log).not.toHaveBeenCalled();

    const fallo = Object.assign(new Error('secreto en host-privado'), {
      code: 'ECONNREFUSED',
    });
    cliente.emit('error', fallo);
    cliente.emit('error', fallo);
    cliente.emit('ready');
    cliente.emit('ready');

    expect(warn).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledOnce();
    expect(registrado()).toContain('ECONNREFUSED');
    expect(registrado()).not.toMatch(/secreto|usuario|host-privado/);
  });

  it('con una URL inválida no tumba el arranque ni muestra el valor', async () => {
    vi.mocked(createClient).mockImplementation(() => {
      throw new TypeError('Invalid URL: redis://usuario:secreto@@mal');
    });

    const servicio = crearServicio({
      REDIS_URL: 'redis://usuario:secreto@@mal',
    });
    servicio.onModuleInit();
    const fallo = await servicio.existe('a').catch((e: unknown) => e);
    await servicio.onModuleDestroy();

    expect(fallo).toBeInstanceOf(RedisNoDisponibleError);
    expect((fallo as Error).cause).toBeDefined();
    expect(String((fallo as Error).cause)).not.toContain('secreto');
    expect(registrado()).toContain('REDIS_URL no es válida');
    expect(registrado()).not.toContain('secreto');
  });
});

describe('RedisService: operaciones', () => {
  it('evalúa un script con sus claves y argumentos', async () => {
    const servicio = crearServicio();

    await expect(servicio.evaluar('return 1', ['k'], ['a'])).resolves.toEqual([
      1, 0,
    ]);
    expect(cliente.eval).toHaveBeenCalledWith('return 1', {
      keys: ['k'],
      arguments: ['a'],
    });
  });

  it('guarda un valor con vencimiento en segundos', async () => {
    await crearServicio().guardarConVencimiento('k', 'v', 30);

    expect(cliente.set).toHaveBeenCalledWith('k', 'v', {
      expiration: { type: 'EX', value: 30 },
    });
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza un vencimiento que no es un entero positivo (%s)',
    async (segundos) => {
      await expect(
        crearServicio().guardarConVencimiento('k', 'v', segundos),
      ).rejects.toThrow(RangeError);
      expect(cliente.set).not.toHaveBeenCalled();
    },
  );

  it.each([
    [1, true],
    [0, false],
  ])('indica si la clave existe (%s)', async (respuesta, esperado) => {
    cliente.exists.mockResolvedValue(respuesta);

    await expect(crearServicio().existe('k')).resolves.toBe(esperado);
  });

  it.each(['eval', 'set', 'exists'] as const)(
    'convierte el fallo de %s en RedisNoDisponibleError',
    async (comando) => {
      const causa = new Error('redis://usuario:secreto@host');
      cliente[comando].mockRejectedValue(causa);
      const servicio = crearServicio();
      const operaciones = {
        eval: () => servicio.evaluar('s', [], []),
        set: () => servicio.guardarConVencimiento('k', 'v', 1),
        exists: () => servicio.existe('k'),
      };

      const fallo = await operaciones[comando]().catch((e: unknown) => e);

      expect(fallo).toBeInstanceOf(RedisNoDisponibleError);
      expect((fallo as Error).message).toBe('Redis no está disponible');
      expect((fallo as Error).cause).toBe(causa);
    },
  );
});

describe('RedisService: cierre', () => {
  it('destruye el cliente si no está listo', async () => {
    cliente.isReady = false;

    await crearServicio().onModuleDestroy();

    expect(cliente.destroy).toHaveBeenCalledOnce();
    expect(cliente.close).not.toHaveBeenCalled();
  });

  it('cierra ordenadamente si está listo y no deja temporizadores', async () => {
    vi.useFakeTimers();

    await crearServicio().onModuleDestroy();

    expect(cliente.close).toHaveBeenCalledOnce();
    expect(cliente.destroy).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('destruye el cliente si el cierre tarda más de un segundo', async () => {
    vi.useFakeTimers();
    cliente.close.mockReturnValue(new Promise(() => {}));

    const cierre = crearServicio().onModuleDestroy();
    await vi.advanceTimersByTimeAsync(999);
    expect(cliente.destroy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await cierre;

    expect(cliente.destroy).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
