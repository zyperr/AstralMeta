import { randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { pipeline } from 'node:stream/promises';

export interface DimbreathDownloaderOptions {
  baseUrl: string;
  /** Directorio de la caché en disco. */
  cacheDir: string;
  /** Vigencia de la copia en disco. 0 = caché desactivada (ni lee ni escribe). */
  ttlMs: number;
  /** Reintentos además del primer intento (por defecto 3). */
  maxRetries?: number;
  /** Tope de cada espera entre reintentos (por defecto 60 s). */
  maxDelayMs?: number;
  /** Base del backoff exponencial (por defecto 1 s). */
  baseDelayMs?: number;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  logger?: { log(msg: string): void; warn(msg: string): void };
}

/** Falla de descarga cuyo mensaje ya trae el prefijo "No se pudo descargar ...". */
export class DimbreathDownloadError extends Error {
  constructor(path: string, motivo: string) {
    super(`No se pudo descargar ${path} de Dimbreath: ${motivo}`);
    this.name = 'DimbreathDownloadError';
  }
}

const MINUTO_MS = 60_000;

/**
 * Descarga archivos del repositorio de Dimbreath con caché en disco, reintentos
 * ante 429/5xx (respetando Retry-After) y respaldo con la copia vencida.
 * Lógica pura: no depende de Nest.
 */
export class DimbreathDownloader {
  private readonly baseUrl: string;
  private readonly cacheDir: string;
  private readonly ttlMs: number;
  private readonly maxRetries: number;
  private readonly maxDelayMs: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn?: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private readonly logger: { log(msg: string): void; warn(msg: string): void };
  private readonly enCurso = new Map<string, Promise<string>>();

  constructor(options: DimbreathDownloaderOptions) {
    this.baseUrl = options.baseUrl;
    this.cacheDir = options.cacheDir;
    this.ttlMs = options.ttlMs;
    this.maxRetries = options.maxRetries ?? 3;
    this.maxDelayMs = options.maxDelayMs ?? 60_000;
    this.baseDelayMs = options.baseDelayMs ?? 1_000;
    this.fetchFn = options.fetchFn;
    this.sleep =
      options.sleep ??
      ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    this.now = options.now ?? (() => Date.now());
    this.logger = options.logger ?? { log: () => {}, warn: () => {} };
  }

  /**
   * Devuelve el contenido del archivo como texto. Lanza un Error en español si
   * no se pudo conseguir ni descargado ni desde una copia en disco.
   */
  getText(path: string): Promise<string> {
    const existente = this.enCurso.get(path);
    if (existente) return existente;

    const promesa = this.cargar(path).finally(() => {
      this.enCurso.delete(path);
    });
    this.enCurso.set(path, promesa);
    return promesa;
  }

  private async cargar(path: string): Promise<string> {
    const archivo = this.rutaEnDisco(path);

    if (this.ttlMs <= 0) {
      const res = await this.descargar(path);
      return res.text();
    }

    const edadMs = await this.edadDeLaCopia(archivo);
    if (edadMs !== null && edadMs < this.ttlMs) {
      this.logger.log(
        `Dimbreath ${path} desde caché (hace ${this.minutos(edadMs)} min)`,
      );
      return readFile(archivo, 'utf8');
    }

    try {
      const res = await this.descargar(path);
      await this.guardar(res, archivo);
      return await readFile(archivo, 'utf8');
    } catch (error) {
      if (edadMs !== null) {
        try {
          const copia = await readFile(archivo, 'utf8');
          this.logger.warn(
            `No se pudo descargar ${path} de Dimbreath (${this.motivo(error)}); usando copia en caché vencida de hace ${this.minutos(edadMs)} min`,
          );
          return copia;
        } catch {
          // la copia tampoco se puede leer: se informa el error original
        }
      }
      throw error;
    }
  }

  /** Descarga con reintentos. Devuelve solo respuestas OK; si no, lanza. */
  private async descargar(path: string): Promise<Response> {
    const url = `${this.baseUrl}/${path}`;
    let ultimoMotivo = 'sin respuesta';

    for (let intento = 0; intento <= this.maxRetries; intento++) {
      let res: Response | null = null;
      let retryAfter: string | null = null;

      try {
        const fetchFn = this.fetchFn ?? globalThis.fetch;
        res = await fetchFn(url);
        if (res.ok) return res;

        retryAfter = res.headers?.get('retry-after') ?? null;
        ultimoMotivo = `respuesta ${res.status}`;
        // Se descarta el cuerpo para liberar la conexión.
        await res.body?.cancel().catch(() => undefined);

        const reintentable = res.status === 429 || res.status >= 500;
        if (!reintentable) throw new DimbreathDownloadError(path, ultimoMotivo);
      } catch (error) {
        if (error instanceof DimbreathDownloadError) throw error;
        ultimoMotivo = this.motivo(error);
      }

      if (intento === this.maxRetries) break;

      const espera = this.esperaMs(intento, retryAfter);
      this.logger.warn(
        `Dimbreath ${res ? `respondió ${res.status}` : `falló (${ultimoMotivo})`} para ${path}; reintento ${intento + 1}/${this.maxRetries} en ${Math.round(espera / 1000)} s`,
      );
      await this.sleep(espera);
    }

    throw new DimbreathDownloadError(path, ultimoMotivo);
  }

  private esperaMs(intento: number, retryAfter: string | null): number {
    const indicada = this.parsearRetryAfter(retryAfter);
    const espera =
      indicada ??
      this.baseDelayMs * 2 ** intento + Math.random() * this.baseDelayMs;
    return Math.min(Math.max(0, espera), this.maxDelayMs);
  }

  private parsearRetryAfter(valor: string | null): number | null {
    if (!valor) return null;
    const texto = valor.trim();
    if (/^\d+$/.test(texto)) return parseInt(texto, 10) * 1000;
    const fecha = Date.parse(texto);
    if (Number.isNaN(fecha)) return null;
    return Math.max(0, fecha - this.now());
  }

  /** Escritura atómica: archivo temporal en el mismo directorio y rename. */
  private async guardar(res: Response, archivo: string): Promise<void> {
    await mkdir(dirname(archivo), { recursive: true });
    const tmp = `${archivo}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    try {
      if (res.body) {
        await pipeline(
          Readable.fromWeb(res.body as unknown as NodeReadableStream),
          createWriteStream(tmp),
        );
      } else {
        await writeFile(tmp, await res.text());
      }
      await rename(tmp, archivo);
    } catch (error) {
      await rm(tmp, { force: true });
      throw error;
    }
  }

  /** Edad de la copia en disco en ms, o null si no existe. */
  private async edadDeLaCopia(archivo: string): Promise<number | null> {
    try {
      const info = await stat(archivo);
      return Math.max(0, this.now() - info.mtimeMs);
    } catch {
      return null;
    }
  }

  private rutaEnDisco(path: string): string {
    const segmentos = path.split(/[\\/]/);
    if (
      path.length === 0 ||
      isAbsolute(path) ||
      segmentos.some((s) => s === '..' || s === '')
    ) {
      throw new Error(`Ruta de Dimbreath no válida: ${path}`);
    }
    return join(this.cacheDir, ...segmentos);
  }

  private minutos(ms: number): number {
    return Math.round(ms / MINUTO_MS);
  }

  private motivo(error: unknown): string {
    if (error instanceof DimbreathDownloadError) {
      return error.message.replace(
        /^No se pudo descargar .* de Dimbreath: /,
        '',
      );
    }
    return error instanceof Error ? error.message : String(error);
  }
}
