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

/**
 * Material de ascensión tal como lo devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/character-promotion.entity.ts y promotion-material.entity.ts
 */
export interface PromotionMaterialApi {
  id: number;
  item_id: number;
  quantity: number;
}

/**
 * Promoción (ascensión) de un personaje tal como la devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/character-promotion.entity.ts y promotion-material.entity.ts
 */
export interface CharacterPromotionApi {
  id: number;
  /** 0..6 */
  ascension_level: number;
  hp_base: number;
  hp_step: number;
  atk_base: number;
  atk_step: number;
  def_base: number;
  def_step: number;
  spd_base: number;
  spd_step: number;
  taunt_base: number;
  taunt_step: number;
  crit_rate_base: number;
  crit_rate_step: number;
  crit_dmg_base: number;
  crit_dmg_step: number;
  materials: PromotionMaterialApi[];
}

/** Respuesta de GET /characters/:id. */
export interface CharacterDetailApi extends CharacterBasic {
  promotions: CharacterPromotionApi[];
  /** Llegan en la respuesta pero la pantalla todavía no los usa. */
  skills: unknown[];
  skill_trees: unknown[];
}

/** Crecimiento de un stat: valor = base + step × (nivel − 1). */
export interface StatGrowth {
  base: number;
  step: number;
}

export interface PromotionStats {
  ascension: number;
  hp: StatGrowth;
  atk: StatGrowth;
  def: StatGrowth;
  spd: StatGrowth;
}

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

/** Lo que usa la pantalla de detalle (modelo interno). */
export interface CharacterDetail {
  id: number;
  name: string;
  rarity: CharacterRarity;
  element: ElementId;
  path: PathId;
  /** Energía necesaria para la definitiva. */
  energy: number | null;
  /** Arte recortado (preview). */
  image: string;
  icon: string;
  /** Promociones 0..6 ordenadas por ascensión. */
  promotions: PromotionStats[];
}
