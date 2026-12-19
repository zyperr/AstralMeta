import { useCallback, useMemo, useState, type RefObject } from "react";
import {
  buildSearchIndex,
  hasActiveFilters,
  matchesQuery,
  resetFilters as resetCatalogFilters,
} from "../utils/catalog-filters";
import { facetCounts } from "../utils/facets";
import { useScrollToResults } from "./useScrollToResults";
import { useSyncFiltersToUrl } from "./useUrlFilters";

type FacetValue = string | number;

/** Descripción de una faceta contable: qué filtro se omite y qué valor(es) tiene cada ítem. */
export interface FacetSpec<T, K extends string> {
  /** Faceta que se omite al contar (la del propio filtro). */
  skip: K;
  /** Valor o valores del ítem en esa faceta (varios, p. ej., para bonificaciones). */
  key: (item: T) => FacetValue | readonly FacetValue[];
}

interface UseCatalogFiltersOptions<
  T,
  F extends { query: string },
  K extends string,
  S extends Record<string, FacetSpec<T, K>>,
> {
  items: readonly T[];
  /** Filtros iniciales; se pasa tal cual a `useState` (puede ser un inicializador perezoso). */
  initialFilters: F | (() => F);
  defaultFilters: F;
  /** `filtersToSearch` del adaptador de la feature. Debe ser estable. */
  toSearch: (filters: F) => string;
  /** Campos que "Restablecer filtros" conserva (p. ej. el orden). Por defecto, ninguno. */
  keepOnReset?: readonly (keyof F)[];
  /** Texto buscable del ítem. Debe ser estable. */
  searchText: (item: T) => string;
  /** Predicados propios de cada faceta, sin la búsqueda de texto. Debe ser estable. */
  matchesFacets: (item: T, filters: F, skip?: K) => boolean;
  /** Facetas contables. Debe ser estable. */
  facets: S;
  /** Comparador según los filtros; `undefined` deja el orden original. Debe ser estable. */
  compare?: (filters: F) => ((a: T, b: T) => number) | undefined;
}

interface UseCatalogFiltersResult<
  T,
  F,
  K extends string,
  S extends Record<string, FacetSpec<T, K>>,
> {
  filters: F;
  setFilters: (filters: F | ((current: F) => F)) => void;
  /** Aplica un cambio parcial a los filtros. */
  set: (patch: Partial<F>) => void;
  /** Aplica los filtros (y la búsqueda) a un ítem, omitiendo opcionalmente una faceta. */
  matches: (item: T, filters: F, skip?: K) => boolean;
  /** Ítems que pasan los filtros, ya ordenados si hay comparador. */
  visible: T[];
  /** Conteo por opción de cada faceta, según los demás filtros. */
  counts: { [N in keyof S]: (value: FacetValue | "all") => number };
  hasFilters: boolean;
  resetFilters: () => void;
  /** Ref del contenedor de resultados al que se lleva el scroll al cambiar los filtros. */
  resultsRef: RefObject<HTMLDivElement | null>;
}

/**
 * Lógica común de los catálogos filtrables: estado de filtros sincronizado con la URL, índice
 * de búsqueda, filtrado, orden, conteos por faceta, restablecer y scroll a los resultados.
 *
 * `searchText`, `matchesFacets`, `facets`, `compare` y `toSearch` deben ser estables entre
 * renders (definidos a nivel de módulo o memoizados): de lo contrario se recalcula el índice,
 * la lista visible y los conteos en cada render.
 */
export function useCatalogFilters<
  T,
  F extends { query: string },
  K extends string,
  S extends Record<string, FacetSpec<T, K>>,
>({
  items,
  initialFilters,
  defaultFilters,
  toSearch,
  keepOnReset = [],
  searchText,
  matchesFacets,
  facets,
  compare,
}: UseCatalogFiltersOptions<T, F, K, S>): UseCatalogFiltersResult<T, F, K, S> {
  const [filters, setFilters] = useState<F>(initialFilters);
  const set = (patch: Partial<F>) => setFilters((f) => ({ ...f, ...patch }));
  useSyncFiltersToUrl(filters, toSearch);

  const index = useMemo(() => buildSearchIndex(items, searchText), [items, searchText]);

  const matches = useCallback(
    (item: T, f: F, skip?: K) =>
      matchesFacets(item, f, skip) && matchesQuery(index.get(item), f.query),
    [matchesFacets, index],
  );

  const visible = useMemo(() => {
    const list = items.filter((item) => matches(item, filters));
    const cmp = compare?.(filters);
    return cmp ? list.sort(cmp) : list;
  }, [items, filters, matches, compare]);

  const counts = useMemo(() => {
    const result: Record<string, (value: FacetValue | "all") => number> = {};
    for (const [name, spec] of Object.entries(facets)) {
      result[name] = facetCounts<T, F, K, FacetValue>(
        items,
        filters,
        matches,
        spec.skip,
        spec.key,
      );
    }
    return result as { [N in keyof S]: (value: FacetValue | "all") => number };
  }, [items, filters, matches, facets]);

  const hasFilters = hasActiveFilters(filters, defaultFilters, keepOnReset, toSearch);
  const resetFilters = () =>
    setFilters(resetCatalogFilters(filters, defaultFilters, keepOnReset));
  const resultsRef = useScrollToResults<HTMLDivElement>(toSearch(filters));

  return { filters, setFilters, set, matches, visible, counts, hasFilters, resetFilters, resultsRef };
}
