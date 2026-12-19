import { Injectable, Logger } from '@nestjs/common';

export const FANDOM_API_URL = 'https://honkai-star-rail.fandom.com/api.php';

const USER_AGENT = 'AstralMeta-sync/1.0';
const REQUEST_TIMEOUT_MS = 20000;
const BATCH_SIZE = 50;
const BATCH_PAUSE_MS = 300;

interface MediaWikiResponse {
  error?: { info?: string };
  continue?: { cmcontinue?: string };
  query?: {
    categorymembers?: { title: string }[];
    pages?: {
      title: string;
      missing?: boolean;
      revisions?: { slots?: { main?: { content?: string } } }[];
      imageinfo?: { url?: string }[];
    }[];
  };
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve();

/**
 * Cliente mínimo de la API MediaWiki de la wiki de Fandom de Honkai: Star Rail (sin autenticación).
 * Nunca lanza: si algo falla devuelve null y deja un warn, para que el sync pueda continuar.
 */
@Injectable()
export class FandomWikiService {
  private readonly logger = new Logger(FandomWikiService.name);

  /** Pausa entre lotes de requests (se baja en los tests). */
  batchPauseMs = BATCH_PAUSE_MS;

  /** URL base: `FANDOM_API_URL` del entorno (útil para probar el fallo de la wiki) o la constante. */
  private get baseUrl(): string {
    return process.env.FANDOM_API_URL?.trim() || FANDOM_API_URL;
  }

  /** Títulos de las páginas (espacio principal) de una categoría, siguiendo la paginación. */
  async categoryMembers(category: string): Promise<string[] | null> {
    const titles: string[] = [];
    let cmcontinue: string | undefined;
    do {
      const json = await this.request({
        action: 'query',
        list: 'categorymembers',
        cmtitle: `Category:${category}`,
        cmlimit: '500',
        cmnamespace: '0',
        ...(cmcontinue ? { cmcontinue } : {}),
      });
      if (!json) return null;
      for (const member of json.query?.categorymembers ?? []) titles.push(member.title);
      cmcontinue = json.continue?.cmcontinue;
      if (cmcontinue) await sleep(this.batchPauseMs);
    } while (cmcontinue);
    return titles;
  }

  /** Wikitexto de cada página (título -> contenido). Todo o nada: si falla un lote devuelve null. */
  async pageContents(titles: string[]): Promise<Map<string, string> | null> {
    const contents = new Map<string, string>();
    for (let i = 0; i < titles.length; i += BATCH_SIZE) {
      if (i > 0) await sleep(this.batchPauseMs);
      const json = await this.request({
        action: 'query',
        prop: 'revisions',
        rvprop: 'content',
        rvslots: 'main',
        titles: titles.slice(i, i + BATCH_SIZE).join('|'),
      });
      if (!json) return null;
      for (const page of json.query?.pages ?? []) {
        const content = page.revisions?.[0]?.slots?.main?.content;
        if (!page.missing && typeof content === 'string') contents.set(page.title, content);
      }
    }
    return contents;
  }

  /**
   * URL de cada archivo de imagen (nombre sin "File:", con espacios -> URL). Se empareja por el título
   * normalizado que devuelve la API (que cambia `_` por espacio). Todo o nada.
   */
  async imageUrls(files: string[]): Promise<Map<string, string> | null> {
    const urls = new Map<string, string>();
    for (let i = 0; i < files.length; i += BATCH_SIZE) {
      if (i > 0) await sleep(this.batchPauseMs);
      const json = await this.request({
        action: 'query',
        prop: 'imageinfo',
        iiprop: 'url',
        titles: files
          .slice(i, i + BATCH_SIZE)
          .map((file) => `File:${file}`)
          .join('|'),
      });
      if (!json) return null;
      for (const page of json.query?.pages ?? []) {
        const url = page.imageinfo?.[0]?.url;
        if (page.missing || !url) continue;
        urls.set(page.title.replace(/^File:/i, ''), url);
      }
    }
    return urls;
  }

  private async request(params: Record<string, string>): Promise<MediaWikiResponse | null> {
    const query = new URLSearchParams({ ...params, format: 'json', formatversion: '2' });
    try {
      const res = await fetch(`${this.baseUrl}?${query.toString()}`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!res.ok) {
        this.logger.warn(`La wiki de Fandom respondió ${res.status} (${params.action}/${params.list ?? params.prop})`);
        return null;
      }
      const json = (await res.json()) as MediaWikiResponse;
      if (json.error) {
        this.logger.warn(`La wiki de Fandom devolvió un error: ${json.error.info ?? 'desconocido'}`);
        return null;
      }
      return json;
    } catch (error) {
      const motivo = error instanceof Error ? error.message : String(error);
      this.logger.warn(`No se pudo consultar la wiki de Fandom: ${motivo}`);
      return null;
    }
  }
}
