import type { PathId } from "../../light-cones/interfaces/light-cone.interface";
import type { CharacterRarity, ElementId } from "../utils/character.meta";

/**
 * Un personaje tal como lo devuelve GET /characters (entidad Character del backend).
 * Mantener sincronizado con backend/src/entities/character.entity.ts.
 * Las imágenes ya llegan como URL completas.
 */
export interface CharacterBasic {
  id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  max_sp: number | null;
  icon: string;
  preview: string;
  portrait: string;
}

export interface PaginatedCharacters {
  data: CharacterBasic[];
  meta: {
    total: number;
    page: number;
    last_page: number;
  };
}

/** Lo que usa la galería (modelo interno). Se arma desde CharacterBasic con toCharacterCard. */
export interface CharacterCardData {
  id: number;
  name: string;
  rarity: CharacterRarity;
  element: ElementId;
  path: PathId;
  /** Energía necesaria para la definitiva. */
  energy: number | null;
  /** Arte recortado con fondo transparente, proporción 3:4. */
  image: string;
}

export type CharacterSort = "rarity" | "name";

export interface CharacterFilters {
  query: string;
  element: ElementId | null;
  path: PathId | null;
  rarity: CharacterRarity | null;
  sort: CharacterSort;
}
