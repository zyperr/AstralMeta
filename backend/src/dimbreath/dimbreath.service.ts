import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isAbsolute, join, resolve } from 'node:path';
import {
  DimbreathDownloadError,
  DimbreathDownloader,
} from './dimbreath-cache.js';

export const DIMBREATH_BASE_URL =
  'https://gitlab.com/Dimbreath/turnbasedgamedata/-/raw/main';

const TTL_POR_DEFECTO_MINUTOS = 60;

@Injectable()
export class DimbreathService {
  private readonly logger = new Logger(DimbreathService.name);
  private readonly downloader: DimbreathDownloader;

  constructor(@Optional() config?: ConfigService) {
    const leer = (clave: string): string | undefined => {
      const valor = config?.get<string>(clave) ?? process.env[clave];
      return valor === undefined || valor.trim() === ''
        ? undefined
        : valor.trim();
    };

    const dirConfigurado = leer('DIMBREATH_CACHE_DIR');
    const cacheDir = dirConfigurado
      ? isAbsolute(dirConfigurado)
        ? dirConfigurado
        : resolve(process.cwd(), dirConfigurado)
      : join(process.cwd(), '.cache', 'dimbreath');

    const ttlTexto = leer('DIMBREATH_CACHE_TTL_MINUTES');
    const ttlLeido = ttlTexto === undefined ? NaN : Number(ttlTexto);
    const ttlMinutos =
      Number.isFinite(ttlLeido) && ttlLeido >= 0
        ? ttlLeido
        : TTL_POR_DEFECTO_MINUTOS;

    this.downloader = new DimbreathDownloader({
      baseUrl: DIMBREATH_BASE_URL,
      cacheDir,
      ttlMs: ttlMinutos * 60_000,
      logger: this.logger,
    });

    this.logger.log(
      ttlMinutos === 0
        ? 'Caché de descargas de Dimbreath desactivada (TTL 0)'
        : `Caché de descargas de Dimbreath en ${cacheDir} (vigencia ${ttlMinutos} min)`,
    );
  }

  /**
   * Descarga un archivo del repositorio de Dimbreath como texto. Nunca lanza:
   * si falla, loguea el motivo y devuelve null para que el sync pueda continuar.
   */
  async fetchText(path: string): Promise<string | null> {
    return this.download(path, (texto) => texto);
  }

  /**
   * Descarga un JSON del repositorio de Dimbreath. Nunca lanza: si falla,
   * loguea el motivo y devuelve null para que el sync pueda continuar.
   */
  async fetchJson<T>(path: string): Promise<T | null> {
    return this.download(path, (texto) => JSON.parse(texto) as T);
  }

  private async download<T>(
    path: string,
    convertir: (texto: string) => T,
  ): Promise<T | null> {
    try {
      return convertir(await this.downloader.getText(path));
    } catch (error) {
      if (error instanceof DimbreathDownloadError) {
        this.logger.warn(error.message);
      } else {
        const motivo = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `No se pudo descargar ${path} de Dimbreath: ${motivo}`,
        );
      }
      return null;
    }
  }

  fetchExcel<T>(fileName: string): Promise<T | null> {
    return this.fetchJson<T>(`ExcelOutput/${fileName}`);
  }
}
