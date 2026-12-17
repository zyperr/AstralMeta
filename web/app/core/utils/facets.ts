/** Quita acentos y pasa a minúsculas, para buscar "cuantico" y encontrar "Cuántico". */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Cuenta, para cada valor de una faceta, cuántos ítems quedan si se aplican todos los
 * filtros salvo el de esa faceta. `key` puede devolver varios valores (p. ej. bonificaciones).
 * El valor "all" es el total de ítems que pasan los demás filtros.
 */
export function facetCounts<T, F, K extends string, V extends string | number>(
  items: readonly T[],
  filters: F,
  matches: (item: T, filters: F, skip?: K) => boolean,
  facet: K,
  key: (item: T) => V | readonly V[],
): (value: V | "all") => number {
  const counts = new Map<V | "all", number>();
  for (const item of items) {
    if (!matches(item, filters, facet)) continue;
    const raw = key(item);
    const values = (Array.isArray(raw) ? raw : [raw]) as readonly V[];
    for (const value of new Set(values)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    counts.set("all", (counts.get("all") ?? 0) + 1);
  }
  return (value) => counts.get(value) ?? 0;
}
