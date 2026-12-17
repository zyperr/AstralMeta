import { Injectable, Logger } from '@nestjs/common';

export const DIMBREATH_BASE_URL =
  'https://gitlab.com/Dimbreath/turnbasedgamedata/-/raw/main';

@Injectable()
export class DimbreathService {
  private readonly logger = new Logger(DimbreathService.name);

  /**
   * Descarga un JSON del repositorio de Dimbreath. Nunca lanza: si falla,
   * loguea el motivo y devuelve null para que el sync pueda continuar.
   */
  async fetchJson<T>(path: string): Promise<T | null> {
    try {
      const res = await fetch(`${DIMBREATH_BASE_URL}/${path}`);
      if (!res.ok) {
        this.logger.warn(
          `No se pudo descargar ${path} de Dimbreath: respuesta ${res.status}`,
        );
        return null;
      }
      return (await res.json()) as T;
    } catch (error) {
      const motivo = error instanceof Error ? error.message : String(error);
      this.logger.warn(`No se pudo descargar ${path} de Dimbreath: ${motivo}`);
      return null;
    }
  }

  fetchExcel<T>(fileName: string): Promise<T | null> {
    return this.fetchJson<T>(`ExcelOutput/${fileName}`);
  }
}
