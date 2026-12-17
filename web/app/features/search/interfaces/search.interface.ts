import type { ElementId, PathId, Rarity } from "../../../core/utils/game.meta";

/**
 * Entrada del índice tal como la devuelve GET /search/index.
 * Mantener sincronizado con backend/src/globalSearch/globalSearch.interfaces.ts.
 */
export interface SearchIndexItemApi {
  type: "character" | "lightCone";
  id: number;
  name: string;
  rarity: number;
  /** URL absoluta o ruta relativa a StarRailRes, p. ej. "icon/character/1102.png". */
  icon: string;
  /** Nombre interno de la vía, p. ej. "Rogue". */
  path: string;
  /** Nombre interno del elemento, p. ej. "Quantum". Solo en personajes. */
  element?: string;
}

export interface SearchIndexApi {
  generatedAt: string;
  items: SearchIndexItemApi[];
}

/** Tipo de resultado del buscador. */
export type SearchKind = "character" | "lightCone";

/** Modelo de pantalla de una entrada del índice. */
export interface SearchEntry {
  kind: SearchKind;
  id: number;
  name: string;
  rarity: Rarity;
  path: PathId;
  /** Solo personajes. */
  element?: ElementId;
  /** URL absoluta del ícono; vacía si la API no trae uno (la UI dibuja un fallback). */
  icon: string;
  href: string;
  /** Nombre sin acentos y en minúsculas, precomputado para no normalizar en cada tecla. */
  normalized: string;
  /**
   * Etiquetas normalizadas del elemento (solo personajes) y de la vía, separadas por espacio.
   * Permiten buscar "cuantico" o "caceria"; se precomputan igual que `normalized`.
   */
  keywords: string;
}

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
}
