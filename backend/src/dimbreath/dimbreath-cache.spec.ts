import { mkdtemp, readdir, rm, readFile, utimes, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DimbreathDownloader } from './dimbreath-cache.js';

const BASE = 'https://ejemplo.test/raw';

describe('DimbreathDownloader', () => {
  let dir: string;
  let ahora: number;
  let sleep: ReturnType<typeof vi.fn>;
  let logger: {
    log: ReturnType<typeof vi.fn<(msg: string) => void>>;
    warn: ReturnType<typeof vi.fn<(msg: string) => void>>;
  };

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dimbreath-'));
    ahora = Date.now();
    sleep = vi.fn().mockResolvedValue(undefined);
    logger = {
      log: vi.fn<(msg: string) => void>(),
      warn: vi.fn<(msg: string) => void>(),
    };
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const crear = (
    fetchFn: ReturnType<typeof vi.fn>,
    extra: { ttlMs?: number; maxDelayMs?: number } = {},
  ) =>
    new DimbreathDownloader({
      baseUrl: BASE,
      cacheDir: dir,
      ttlMs: extra.ttlMs ?? 60_000,
      maxDelayMs: extra.maxDelayMs,
      fetchFn: fetchFn as unknown as typeof fetch,
      sleep: sleep as unknown as (ms: number) => Promise<void>,
      now: () => ahora,
      logger,
    });

  const respuesta = (cuerpo: string, status = 200, headers?: HeadersInit) =>
    new Response(cuerpo, { status, headers });

  it('usa la caché dentro del TTL sin volver a llamar a fetch', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementation(() => Promise.resolve(respuesta('hola')));
    const descargador = crear(fetchFn);

    expect(await descargador.getText('ExcelOutput/X.json')).toBe('hola');
    expect(await descargador.getText('ExcelOutput/X.json')).toBe('hola');

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/ExcelOutput/X.json`);
    expect(await readFile(join(dir, 'ExcelOutput', 'X.json'), 'utf8')).toBe(
      'hola',
    );
    expect(logger.log).toHaveBeenCalledWith(
      expect.stringContaining('ExcelOutput/X.json desde caché'),
    );
  });

  it('vuelve a descargar y actualiza el archivo si la caché venció', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementationOnce(() => Promise.resolve(respuesta('viejo')))
      .mockImplementationOnce(() => Promise.resolve(respuesta('nuevo')));
    const descargador = crear(fetchFn);

    expect(await descargador.getText('TextMap/T.json')).toBe('viejo');
    const archivo = join(dir, 'TextMap', 'T.json');
    const hace2Horas = new Date(ahora - 2 * 60 * 60_000);
    await utimes(archivo, hace2Horas, hace2Horas);

    expect(await descargador.getText('TextMap/T.json')).toBe('nuevo');
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(await readFile(archivo, 'utf8')).toBe('nuevo');
    expect(ahora - (await stat(archivo)).mtimeMs).toBeLessThan(60_000);
  });

  it('con TTL 0 siempre descarga y no crea archivos', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementation(() => Promise.resolve(respuesta('hola')));
    const descargador = crear(fetchFn, { ttlMs: 0 });

    expect(await descargador.getText('ExcelOutput/X.json')).toBe('hola');
    expect(await descargador.getText('ExcelOutput/X.json')).toBe('hola');

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(await readdir(dir)).toEqual([]);
  });

  it('no guarda una respuesta no OK, lanza y no deja temporales', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementation(() => Promise.resolve(respuesta('no existe', 404)));
    const descargador = crear(fetchFn);

    await expect(descargador.getText('ExcelOutput/X.json')).rejects.toThrow(
      'No se pudo descargar ExcelOutput/X.json de Dimbreath: respuesta 404',
    );

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    const archivos = await readdir(dir, { recursive: true });
    expect(
      archivos.filter((a) => a.endsWith('.tmp') || a.endsWith('X.json')),
    ).toEqual([]);
  });

  it('devuelve la copia vencida si la descarga falla en todos los intentos', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementationOnce(() => Promise.resolve(respuesta('copia')))
      .mockImplementation(() => Promise.resolve(respuesta('límite', 429)));
    const descargador = crear(fetchFn);

    await descargador.getText('ExcelOutput/X.json');
    const archivo = join(dir, 'ExcelOutput', 'X.json');
    const hace3Horas = new Date(ahora - 3 * 60 * 60_000);
    await utimes(archivo, hace3Horas, hace3Horas);

    expect(await descargador.getText('ExcelOutput/X.json')).toBe('copia');
    // 1 descarga inicial + 1 intento + 3 reintentos
    expect(fetchFn).toHaveBeenCalledTimes(5);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('usando copia en caché vencida de hace'),
    );
  });

  it('lanza si falla con 429 y no hay copia', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementation(() => Promise.resolve(respuesta('límite', 429)));
    const descargador = crear(fetchFn);

    await expect(descargador.getText('X.json')).rejects.toThrow(
      'No se pudo descargar X.json de Dimbreath: respuesta 429',
    );
    expect(fetchFn).toHaveBeenCalledTimes(4);
    expect(sleep).toHaveBeenCalledTimes(3);
  });

  it('respeta Retry-After al reintentar un 429', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementationOnce(() =>
        Promise.resolve(respuesta('límite', 429, { 'Retry-After': '7' })),
      )
      .mockImplementationOnce(() => Promise.resolve(respuesta('contenido')));
    const descargador = crear(fetchFn);

    expect(await descargador.getText('X.json')).toBe('contenido');
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(7000);
    expect(logger.warn).toHaveBeenCalledWith(
      'Dimbreath respondió 429 para X.json; reintento 1/3 en 7 s',
    );
  });

  it('usa backoff acotado por maxDelayMs ante un 503 sin Retry-After', async () => {
    const fetchFn = vi
      .fn()
      .mockImplementationOnce(() => Promise.resolve(respuesta('caído', 503)))
      .mockImplementationOnce(() => Promise.resolve(respuesta('contenido')));
    const descargador = crear(fetchFn, { maxDelayMs: 1500 });

    expect(await descargador.getText('X.json')).toBe('contenido');
    expect(sleep).toHaveBeenCalledTimes(1);
    const espera = sleep.mock.calls[0][0] as number;
    expect(espera).toBeGreaterThanOrEqual(1000);
    expect(espera).toBeLessThanOrEqual(1500);
  });

  it('reintenta ante errores de red', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('sin red'))
      .mockImplementationOnce(() => Promise.resolve(respuesta('contenido')));
    const descargador = crear(fetchFn);

    expect(await descargador.getText('X.json')).toBe('contenido');
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it('deduplica pedidos simultáneos del mismo archivo', async () => {
    const fetchFn = vi.fn().mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return respuesta('hola');
    });
    const descargador = crear(fetchFn);

    const [a, b] = await Promise.all([
      descargador.getText('ExcelOutput/X.json'),
      descargador.getText('ExcelOutput/X.json'),
    ]);

    expect(a).toBe('hola');
    expect(b).toBe('hola');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('rechaza rutas con .. o absolutas', async () => {
    const fetchFn = vi.fn();
    const descargador = crear(fetchFn);

    await expect(descargador.getText('../secreto.json')).rejects.toThrow(
      'no válida',
    );
    await expect(descargador.getText('/etc/passwd')).rejects.toThrow(
      'no válida',
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
