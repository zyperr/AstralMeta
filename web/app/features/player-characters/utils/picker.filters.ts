import { ELEMENT_ORDER, PATH_ORDER, type ElementId, type PathId } from "../../../core/utils/game.meta";
import { one, type SearchParams } from "../../../core/utils/search-params";
import { ROUTES } from "../../../core/utils/routes";
import type { PickerCharacter } from "../interfaces/character-editor.interface";

export interface PickerFilters {
  query: string;
  path: PathId | null;
  element: ElementId | null;
  rarity: 4 | 5 | null;
}

export type PickerFacet = "path" | "element" | "rarity";

export const DEFAULT_PICKER_FILTERS: PickerFilters = { query: "", path: null, element: null, rarity: null };

/** Lee ?q=&via=&elemento=&rareza= ignorando valores inválidos, como el resto de los catálogos. */
export function parsePickerFilters(params: SearchParams): PickerFilters {
  const path = one(params.via);
  const element = one(params.elemento);
  const rarity = Number(one(params.rareza));
  return {
    query: (one(params.q) ?? "").trim(),
    path: path && PATH_ORDER.includes(path as PathId) ? (path as PathId) : null,
    element: element && ELEMENT_ORDER.includes(element as ElementId) ? (element as ElementId) : null,
    rarity: rarity === 4 || rarity === 5 ? rarity : null,
  };
}

/** Inverso de parsePickerFilters: solo escribe lo que difiere del valor por defecto. */
export function pickerFiltersToSearch(filters: PickerFilters): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.path) params.set("via", filters.path);
  if (filters.element) params.set("elemento", filters.element);
  if (filters.rarity) params.set("rareza", String(filters.rarity));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Los filtros de faceta (sin la búsqueda), omitiendo opcionalmente una para contar sus opciones. */
export function matchesPicker(character: PickerCharacter, filters: PickerFilters, skip?: PickerFacet): boolean {
  if (skip !== "path" && filters.path && character.path !== filters.path) return false;
  if (skip !== "element" && filters.element && character.element !== filters.element) return false;
  if (skip !== "rarity" && filters.rarity && character.rarity !== filters.rarity) return false;
  return true;
}

/** Un personaje ya guardado abre su edición en lugar de repetirse (R27); los dos van al mismo editor. */
export function pickerTarget(characterId: number, owned: ReadonlySet<number>): { owned: boolean; href: string } {
  return { owned: owned.has(characterId), href: ROUTES.misPersonajeEditar(characterId) };
}
