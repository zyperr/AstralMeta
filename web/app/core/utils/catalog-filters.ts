import { normalize } from "./facets";

/**
 * Construye el índice de búsqueda de un catálogo: cada ítem se asocia a su texto buscable
 * ya normalizado (sin acentos y en minúsculas), para no recalcularlo en cada pulsación.
 */
export function buildSearchIndex<T>(
  items: readonly T[],
  text: (item: T) => string,
): Map<T, string> {
  return new Map(items.map((item) => [item, normalize(text(item))]));
}

/** Indica si el texto indexado de un ítem contiene la búsqueda. Una búsqueda vacía acepta todo. */
export function matchesQuery(haystack: string | undefined, query: string): boolean {
  const q = normalize(query.trim());
  return !q || (haystack?.includes(q) ?? false);
}

/**
 * Devuelve los filtros por defecto conservando los campos de `keep` (p. ej. el orden,
 * que "Restablecer filtros" no debe tocar).
 */
export function resetFilters<F>(filters: F, defaults: F, keep: readonly (keyof F)[]): F {
  const next = { ...defaults };
  for (const key of keep) next[key] = filters[key];
  return next;
}

/**
 * Indica si hay filtros activos: serializa los filtros ignorando los campos de `keep`
 * (se toman de los valores por defecto) y comprueba que la búsqueda resultante no esté vacía.
 */
export function hasActiveFilters<F>(
  filters: F,
  defaults: F,
  keep: readonly (keyof F)[],
  toSearch: (filters: F) => string,
): boolean {
  const comparable = { ...filters };
  for (const key of keep) comparable[key] = defaults[key];
  return toSearch(comparable) !== "";
}
