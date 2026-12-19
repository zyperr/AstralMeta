import { Injectable, Logger } from '@nestjs/common';
import {
  createCloudinaryStore,
  EnemyImageStoreError,
  type EnemyImageStore,
} from './cloudinary-store.js';
import {
  ENEMY_PUBLIC_ID_PREFIX,
  isCloudinaryUrl,
  spriteDownloadUrl,
  spritePublicId,
  type SpriteSource,
} from './enemy-sprites.js';

const DOWNLOAD_TIMEOUT_MS = 20000;
const DOWNLOAD_RETRIES = 2;
const DOWNLOAD_BACKOFF_MS = 500;
const CONCURRENCY = 4;
/** Errores de Cloudinary que dependen del archivo (imagen inválida) y no cortan el resto. */
const FILE_ERROR_CODES = new Set([400]);

const sleep = (ms: number) =>
  ms > 0
    ? new Promise<void>((resolve) => setTimeout(resolve, ms))
    : Promise.resolve();

export interface ResolveIconsInput {
  enemyIds: number[];
  /** Candidatos de sprite por enemigo, en orden de preferencia. */
  sprites: Map<number, SpriteSource[]>;
  /** Respaldo por enemigo (URL de la wiki o el icono guardado). */
  fallbackIcons: Map<number, string | null>;
  /** Lo que hoy está en la base. */
  storedIcons: Map<number, string | null>;
}

export interface ResolveIconsResult {
  icons: Map<number, string | null>;
  stats: {
    cloudinary: number;
    wiki: number;
    sinImagen: number;
    subidas: number;
    estado: 'ok' | 'sin configurar' | 'error';
  };
}

type FileResult = 'ok' | 'ausente' | 'error';

type Download =
  { result: 'ok'; data: Buffer } | { result: 'ausente' | 'error' };

/** Resumen seguro de un error: nunca incluye el mensaje del SDK. */
function summarizeError(error: unknown): { text: string; httpCode?: number } {
  // El mensaje de EnemyImageStoreError lo armamos nosotros (sin datos del SDK), así que es seguro mostrarlo.
  if (error instanceof EnemyImageStoreError) {
    return { text: error.message, httpCode: error.httpCode };
  }
  return { text: 'error de conexión' };
}

/**
 * Resuelve el icono de cada enemigo: sprite de GitHub (mixuanda/MHYwiki) subido una vez a Cloudinary
 * y, si no hay, el respaldo (wiki). Nunca lanza.
 */
@Injectable()
export class EnemyImagesService {
  private readonly logger = new Logger(EnemyImagesService.name);
  private warnedUnconfigured = false;

  /**
   * Almacén de imágenes. `undefined` = se crea al primer uso con CLOUDINARY_URL; `null` = sin configurar.
   * Los tests lo reemplazan por uno simulado.
   */
  store: EnemyImageStore | null | undefined = undefined;

  /** Descarga de los sprites (se reemplaza en los tests). */
  fetchFn: typeof fetch = (input, init) => fetch(input, init);

  /** Pausa base entre reintentos de descarga (se baja en los tests). */
  retryPauseMs = DOWNLOAD_BACKOFF_MS;

  async resolveIcons(input: ResolveIconsInput): Promise<ResolveIconsResult> {
    try {
      const store = this.getStore();
      return store
        ? await this.resolveWithStore(store, input)
        : this.resolveWithoutStore(input);
    } catch (error) {
      // Red de seguridad: ningún fallo de imágenes debe romper el sync.
      this.logger.warn(
        `No se pudieron resolver las imágenes de enemigos (${summarizeError(error).text}); se conservan los iconos guardados`,
      );
      const icons = new Map<number, string | null>();
      for (const id of input.enemyIds) {
        icons.set(
          id,
          input.storedIcons.get(id) ?? input.fallbackIcons.get(id) ?? null,
        );
      }
      return { icons, stats: this.stats(icons, 0, 'error') };
    }
  }

  private getStore(): EnemyImageStore | null {
    if (this.store !== undefined) return this.store;
    try {
      this.store = createCloudinaryStore();
    } catch (error) {
      this.warnUnconfigured(
        error instanceof Error ? error.message : 'configuración inválida',
      );
      this.store = null;
    }
    return this.store;
  }

  private warnUnconfigured(reason?: string) {
    if (this.warnedUnconfigured) return;
    this.warnedUnconfigured = true;
    this.logger.warn(
      reason
        ? `${reason}: las imágenes de enemigos usan la wiki como respaldo`
        : 'CLOUDINARY_URL no está configurada: las imágenes de enemigos usan la wiki como respaldo',
    );
  }

  private resolveWithoutStore(input: ResolveIconsInput): ResolveIconsResult {
    this.warnUnconfigured();
    const icons = new Map<number, string | null>();
    for (const id of input.enemyIds) {
      const stored = input.storedIcons.get(id) ?? null;
      icons.set(
        id,
        isCloudinaryUrl(stored)
          ? stored
          : (input.fallbackIcons.get(id) ?? null),
      );
    }
    return { icons, stats: this.stats(icons, 0, 'sin configurar') };
  }

  private async resolveWithStore(
    store: EnemyImageStore,
    input: ResolveIconsInput,
  ): Promise<ResolveIconsResult> {
    const icons = new Map<number, string | null>();
    const pending: number[] = [];

    for (const id of input.enemyIds) {
      const first = input.sprites.get(id)?.[0];
      if (!first) {
        icons.set(id, input.fallbackIcons.get(id) ?? null);
        continue;
      }
      const stored = input.storedIcons.get(id) ?? null;
      const url = store.deliveryUrl(spritePublicId(first));
      if (stored === url) icons.set(id, url);
      else pending.push(id);
    }

    let uploads = 0;
    let filesWithError = 0;
    let breakerReason: string | null = null;
    const missing = new Set<string>();
    let listed = new Set<string>();

    const trip = (reason: string) => {
      if (breakerReason) return;
      breakerReason = reason;
      this.logger.warn(
        `Cloudinary falló (${reason}): se detienen las subidas y se conservan los iconos guardados`,
      );
    };

    if (pending.length > 0) {
      try {
        listed = await store.listPublicIds(ENEMY_PUBLIC_ID_PREFIX);
      } catch (error) {
        trip(summarizeError(error).text);
      }
    }

    // Cada archivo se resuelve una sola vez aunque lo compartan varias plantillas.
    const files = new Map<string, Promise<FileResult>>();
    const resolveFile = (source: SpriteSource): Promise<FileResult> => {
      const publicId = spritePublicId(source);
      let promise = files.get(publicId);
      if (!promise) {
        promise = (async (): Promise<FileResult> => {
          if (breakerReason) return 'error';
          if (listed.has(publicId)) return 'ok';
          const download = await this.download(spriteDownloadUrl(source));
          if (download.result !== 'ok') {
            if (download.result === 'ausente') missing.add(source.file);
            return download.result;
          }
          if (breakerReason) return 'error';
          try {
            await store.upload(download.data, publicId);
            uploads++;
            return 'ok';
          } catch (error) {
            const { text, httpCode } = summarizeError(error);
            if (httpCode !== undefined && FILE_ERROR_CODES.has(httpCode)) {
              this.logger.warn(`Cloudinary rechazó ${source.file} (${text})`);
              return 'error';
            }
            trip(text);
            return 'error';
          }
        })().then((result) => {
          if (result === 'error') filesWithError++;
          return result;
        });
        files.set(publicId, promise);
      }
      return promise;
    };

    const resolveEnemy = async (id: number) => {
      const fallback = input.fallbackIcons.get(id) ?? null;
      for (const source of input.sprites.get(id) ?? []) {
        const result = await resolveFile(source);
        if (result === 'ok') {
          icons.set(id, store.deliveryUrl(spritePublicId(source)));
          return;
        }
        if (result === 'error') {
          icons.set(id, input.storedIcons.get(id) ?? fallback);
          return;
        }
      }
      icons.set(id, fallback);
    };

    const queue = [...pending];
    const workers = Array.from(
      { length: Math.min(CONCURRENCY, queue.length) },
      async () => {
        for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
          await resolveEnemy(id);
        }
      },
    );
    await Promise.all(workers);

    // Mismo orden que enemyIds, para un resultado estable.
    const ordered = new Map<number, string | null>();
    for (const id of input.enemyIds) ordered.set(id, icons.get(id) ?? null);

    const estado = breakerReason || filesWithError > 0 ? 'error' : 'ok';
    const stats = this.stats(ordered, uploads, estado);
    this.logger.log(
      `Imágenes de enemigos: ${stats.cloudinary} en Cloudinary, ${stats.wiki} de la wiki, ${stats.sinImagen} sin imagen, ${stats.subidas} subidas (${stats.estado})`,
    );
    if (missing.size > 0) {
      this.logger.warn(
        `${missing.size} archivos de sprites no están en el repo de GitHub (ej. ${[...missing].slice(0, 5).join(', ')})`,
      );
    }
    if (filesWithError > 0 && !breakerReason) {
      this.logger.warn(
        `${filesWithError} archivos de sprites no se pudieron descargar o subir; se conservan los iconos guardados`,
      );
    }
    return { icons: ordered, stats };
  }

  private stats(
    icons: Map<number, string | null>,
    subidas: number,
    estado: ResolveIconsResult['stats']['estado'],
  ): ResolveIconsResult['stats'] {
    let cloudinary = 0;
    let wiki = 0;
    let sinImagen = 0;
    for (const url of icons.values()) {
      if (!url) sinImagen++;
      else if (isCloudinaryUrl(url)) cloudinary++;
      else wiki++;
    }
    return { cloudinary, wiki, sinImagen, subidas, estado };
  }

  /** Descarga un PNG de GitHub: reintenta ante 429, 5xx o red; 404 = ausente del repo. */
  private async download(url: string): Promise<Download> {
    for (let attempt = 0; attempt <= DOWNLOAD_RETRIES; attempt++) {
      if (attempt > 0) await sleep(this.retryPauseMs * attempt);
      try {
        const res = await this.fetchFn(url, {
          signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
        });
        if (res.status === 404) return { result: 'ausente' };
        if (res.status === 429 || res.status >= 500) continue;
        if (!res.ok) return { result: 'error' };
        const type = res.headers.get('content-type') ?? '';
        if (!type.toLowerCase().startsWith('image/'))
          return { result: 'error' };
        return { result: 'ok', data: Buffer.from(await res.arrayBuffer()) };
      } catch {
        // Red o timeout: se reintenta.
      }
    }
    return { result: 'error' };
  }
}
