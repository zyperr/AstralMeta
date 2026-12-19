import type { ElementId, PathId, Rarity } from "../../../core/utils/game.meta";
import type { MaterialGroup, MaterialRarity } from "../../../core/utils/material.meta";

/**
 * Entrada del índice tal como la devuelve GET /search/index.
 * Mantener sincronizado con backend/src/globalSearch/globalSearch.interfaces.ts.
 */
export interface SearchIndexItemApi {
  type: "character" | "lightCone" | "material";
  id: number;
  name: string;
  rarity: number;
  /** URL absoluta o ruta relativa a StarRailRes, p. ej. "icon/character/1102.png". */
  icon: string;
  /** Nombre interno de la vía, p. ej. "Rogue". Ausente en los materiales. */
  path?: string;
  /** Nombre interno del elemento, p. ej. "Quantum". Solo en personajes. */
  element?: string;
  /** Subtipo crudo del ítem, p. ej. "CommonMonsterDrop". Solo en materiales. */
  subType?: string;
}

export interface SearchIndexApi {
  generatedAt: string;
  items: SearchIndexItemApi[];
}

/** Tipo de resultado del buscador. */
export type SearchKind = "character" | "lightCone" | "material";

/** Campos comunes a todas las entradas del índice. */
interface SearchEntryBase {
  id: number;
  name: string;
  /** URL absoluta del ícono; vacía si la API no trae uno (la UI dibuja un fallback). */
  icon: string;
  href: string;
  /** Nombre sin acentos y en minúsculas, precomputado para no normalizar en cada tecla. */
  normalized: string;
  /**
   * Etiquetas normalizadas separadas por espacio: elemento (solo personajes) y vía, o la categoría
   * del material. Permiten buscar "cuantico", "caceria" o "drop de enemigos"; se precomputan igual que `normalized`.
   */
  keywords: string;
}

export interface CharacterSearchEntry extends SearchEntryBase {
  kind: "character";
  rarity: Rarity;
  path: PathId;
  element: ElementId;
}

export interface LightConeSearchEntry extends SearchEntryBase {
  kind: "lightCone";
  rarity: Rarity;
  path: PathId;
}

export interface MaterialSearchEntry extends SearchEntryBase {
  kind: "material";
  rarity: MaterialRarity;
  group: MaterialGroup;
}

/** Modelo de pantalla de una entrada del índice. */
export type SearchEntry = CharacterSearchEntry | LightConeSearchEntry | MaterialSearchEntry;

/** Coincidencia de una consulta con una entrada. */
export interface SearchHit {
  entry: SearchEntry;
  /** Menor es mejor: 0 exacta, 1 prefijo, 2 inicio de palabra, 3 contiene, 4 elemento o vía. */
  rank: number;
  /** Rangos [start, end) sobre `entry.name` para resaltar la coincidencia; vacío si vino por elemento o vía. */
  ranges: Array<[start: number, end: number]>;
  /** Por qué coincidió: el nombre, o el elemento/vía (`keywords`). Ausente en las sugerencias. */
  matchedOn?: "name" | "meta";
}

export interface SearchGroups {
  characters: SearchHit[];
  lightCones: SearchHit[];
  materials: SearchHit[];
}
