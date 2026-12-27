import { matchesQuery } from "../../../core/utils/catalog-filters";
import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  ContentFilters,
  PanelCharacter,
  PendingFilter,
} from "../interfaces/content-status.interface";

export const DEFAULT_FILTERS: ContentFilters = { query: "", pending: "todos" };

const PENDING_FILTERS: readonly PendingFilter[] = ["todos", "sin-build", "sin-resumen"];

const PENDING: Record<PendingFilter, (character: PanelCharacter) => boolean> = {
  todos: () => true,
  "sin-build": (character) => !character.hasBuild,
  "sin-resumen": (character) => !character.hasSummary,
};

/** Lee los filtros de la URL (?q=&filtro=), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): ContentFilters {
  const pending = one(params.filtro);
  return {
    query: one(params.q) ?? DEFAULT_FILTERS.query,
    pending: PENDING_FILTERS.find((value) => value === pending) ?? DEFAULT_FILTERS.pending,
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: ContentFilters): string {
  const p = new URLSearchParams();
  if (filters.query.trim()) p.set("q", filters.query);
  if (filters.pending !== DEFAULT_FILTERS.pending) p.set("filtro", filters.pending);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function filterCharacters(
  characters: readonly PanelCharacter[],
  { query, pending }: ContentFilters,
  index: ReadonlyMap<PanelCharacter, string>,
): PanelCharacter[] {
  return characters.filter(
    (character) => PENDING[pending](character) && matchesQuery(index.get(character), query),
  );
}
