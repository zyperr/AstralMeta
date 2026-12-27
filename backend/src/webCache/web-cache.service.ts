import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const DEFAULT_WEB_URL = 'http://localhost:4000';

/**
 * Tags de caché de la web. Deben coincidir con los de
 * `web/app/core/utils/cache-tags.ts`.
 */
export type WebCacheTag =
  | 'characters'
  | 'light-cones'
  | 'search-index'
  | 'progression'
  | 'materials'
  | 'tiers'
  | 'team-stats';

@Injectable()
export class WebCacheService {
  private readonly logger = new Logger(WebCacheService.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Avisa a la web (Next.js) que invalide la caché de los tags indicados.
   * Nunca lanza: si falla, loguea el motivo y devuelve false para no romper el sync.
   */
  async revalidate(tags: WebCacheTag[]): Promise<boolean> {
    const webUrl = (
      this.config.get<string>('WEB_URL') || DEFAULT_WEB_URL
    ).replace(/\/$/, '');
    const secret = this.config.get<string>('REVALIDATE_SECRET');

    if (!secret) {
      this.logger.warn(
        'No se invalidó la caché de la web: falta REVALIDATE_SECRET',
      );
      return false;
    }

    try {
      const res = await fetch(`${webUrl}/api/revalidate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-revalidate-secret': secret,
        },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        this.logger.warn(
          `No se pudo invalidar la caché de la web (${tags.join(', ')}): respuesta ${res.status}`,
        );
        return false;
      }
      this.logger.log(`Caché de la web invalidada: ${tags.join(', ')}`);
      return true;
    } catch (error) {
      const motivo = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `No se pudo invalidar la caché de la web (${tags.join(', ')}): ${motivo}`,
      );
      return false;
    }
  }
}
