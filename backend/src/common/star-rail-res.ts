export const STAR_RAIL_RES_BASE_URL =
  'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/';

/**
 * Convierte una ruta de StarRailRes en URL completa. Es idempotente: una URL ya completa
 * se devuelve igual, y una ruta vacía o nula da null.
 */
export function toStarRailResUrl(path: string | null | undefined): string | null {
  if (path === null || path === undefined) return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return STAR_RAIL_RES_BASE_URL + trimmed.replace(/^\/+/, '');
}
