import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { CharacterRarity } from "../utils/character.meta";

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
  /** Ícono de la versión femenina del Trazacaminos; null en el resto de personajes. */
  alt_icon: string | null;
  /** Arte recortado (preview) de la versión femenina del Trazacaminos; null en el resto. */
  alt_preview: string | null;
  /** Retrato de la versión femenina del Trazacaminos; null en el resto. */
  alt_portrait: string | null;
}

export interface PaginatedCharacters {
  data: CharacterBasic[];
  meta: {
    total: number;
    page: number;
    last_page: number;
  };
}

/** Arte de la versión femenina del Trazacaminos (image = preview, como en el modelo principal). */
export interface CharacterAltImages {
  icon: string;
  image: string;
  portrait: string;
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
  /** Arte de la versión femenina del Trazacaminos; null si el personaje no tiene variante. */
  altImages: CharacterAltImages | null;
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

/**
 * Habilidad de un personaje tal como la devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/character_skills.entities.ts
 */
export interface CharacterSkillApi {
  id: number;
  name: string;
  max_level: number;
  /** Elemento de la habilidad ("Quantum"…) o "" si no tiene. */
  element: string;
  /** Tipo de habilidad ("ATQ básico", "Talento"…); "" en los ataques del mapa. */
  type_text: string;
  effect_text: string;
  /** Descripción con placeholders (#1[i]%, #2[f1]…). */
  desc: string;
  /** Una fila por nivel; puede ser []. */
  params: number[][];
  /** URL absoluta del ícono. */
  icon: string | null;
}

/**
 * Eidolón de un personaje tal como lo devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/character-rank.entity.ts
 */
export interface CharacterRankApi {
  /** RankID del juego (p. ej. 110201). */
  id: number;
  /** 1..6 */
  rank: number;
  /** Nombre con marcadores crudos ({F#..}{M#..}, <unbreak>…). */
  name: string;
  /** Descripción con marcadores crudos (#1[i]%, <unbreak>, <color=…>, {F#..}{M#..}). */
  desc: string;
  /** Valores para #1, #2… (#1 → params[0]); puede ser []. */
  params: number[];
  /** URL absoluta del ícono. */
  icon: string;
  /** Mejoras de nivel de habilidad (no se usa en la pantalla). */
  level_up_skills: Record<string, number>;
}

/**
 * Material de un nivel de habilidad o rastro tal como lo devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/chatacter_skill_tree.entity.ts.
 */
export interface SkillTreeMaterialApi {
  item_id: number;
  quantity: number;
}

/**
 * Un nivel de un nodo del árbol de habilidades. `levels[n]` es el costo de llegar al nivel n+1 del nodo.
 * Mantener sincronizado con backend/src/entities/chatacter_skill_tree.entity.ts.
 */
export interface SkillTreeLevelApi {
  /** Nivel de personaje mínimo requerido; 0 si no hay requisito. */
  level: number;
  /** Ascensión mínima requerida (0..6). */
  promotion: number;
  /** Bonos de stat de los rastros menores; puede faltar. */
  properties?: { type: string; value: number }[];
  materials: SkillTreeMaterialApi[];
}

/**
 * Nodo del árbol de habilidades (habilidades y rastros) tal como lo devuelve GET /characters/:id.
 * Mantener sincronizado con backend/src/entities/chatacter_skill_tree.entity.ts.
 * Anchors: Point01..04 habilidades, Point05 técnica, Point06..08 rastros mayores,
 * Point09..18 rastros menores, Point19..20 habilidad y talento del mnemoduende (vía Recuerdo).
 */
export interface SkillTreeApi {
  id: number;
  anchor: string;
  max_level: number;
  pre_points: number[];
  icon: string | null;
  levels: SkillTreeLevelApi[];
}

/**
 * Nombre, rareza e ícono de un material, por id de ítem.
 * Mantener sincronizado con backend/src/characters/utils/materials-info.ts.
 */
export interface MaterialInfoApi {
  id: number;
  name: string;
  rarity: number;
  icon: string | null;
}

/**
 * Respuesta de GET /progression/exp?type=1 (EXP necesaria por nivel y libros de EXP).
 * Mantener sincronizado con backend/src/progression/progression.controller.ts.
 */
export interface ProgressionExpApi {
  /** `exp` = EXP para pasar de `level` a `level + 1`; null en el último nivel. */
  levels: { level: number; exp: number | null }[];
  materials: {
    item_id: number;
    exp: number;
    name: string;
    rarity: number;
    icon: string | null;
  }[];
}

/** Respuesta de GET /characters/:id. */
export interface CharacterDetailApi extends CharacterBasic {
  /** Eidolones ordenados por rango. Puede faltar en respuestas antiguas. */
  ranks?: CharacterRankApi[];
  /**
   * Introducción corta del juego, con \n entre párrafos y marcadores crudos ({F#..}{M#..}, <unbreak>…).
   * Puede faltar en respuestas antiguas. Mantener sincronizado con backend/src/entities/character.entity.ts.
   */
  intro?: string | null;
  promotions: CharacterPromotionApi[];
  skills: CharacterSkillApi[];
  /** Habilidades y rastros con su costo de materiales por nivel. */
  skill_trees: SkillTreeApi[];
  /** Nombre, rareza e ícono de cada material usado (clave = id). Puede faltar en backends viejos. */
  materials_info?: Record<string, MaterialInfoApi>;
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

export type SkillKind = "basic" | "skill" | "ultimate" | "talent" | "technique" | "other";

/** Habilidad lista para la pantalla (modelo interno). */
export interface CharacterSkill {
  id: number;
  name: string;
  /** type_text tal cual (p. ej. "Habilidad definitiva"). */
  type: string;
  kind: SkillKind;
  /** effect_text; "" si no trae. */
  effect: string;
  maxLevel: number;
  /** Nivel inicial del slider (máximo base del juego). */
  defaultLevel: number;
  /** Una fila por nivel; [] si la API no trae multiplicadores. */
  params: number[][];
  desc: string;
  icon: string;
}

/** Eidolón listo para la pantalla (modelo interno). */
export interface CharacterEidolon {
  id: number;
  /** 1..6 */
  rank: number;
  /** Nombre con los marcadores del juego sin resolver (se resuelve al pintar, según el género). */
  name: string;
  /** Descripción con los marcadores del juego sin resolver. */
  desc: string;
  params: number[];
  icon: string;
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
  /** Arte de la versión femenina del Trazacaminos; null si el personaje no tiene variante. */
  altImages: CharacterAltImages | null;
  /** Introducción con los marcadores del juego sin resolver (se resuelve al pintar, según el género); null si no hay. */
  intro: string | null;
  /** Promociones 0..6 ordenadas por ascensión. */
  promotions: PromotionStats[];
  /** Habilidades del set normal (más las extra, p. ej. de mnemoduende). */
  skills: CharacterSkill[];
  /** Versión mejorada de las habilidades; null si el personaje no la tiene. */
  enhancedSkills: CharacterSkill[] | null;
  /** Eidolones 1..6 ordenados por rango; [] si la API no los trae. */
  eidolons: CharacterEidolon[];
  /** Costos de materiales de ascensión, habilidades y rastros. */
  materialCosts: CharacterMaterialCosts;
}

/** Cantidad de un material (por id de ítem del juego). */
export interface MaterialStack {
  itemId: number;
  quantity: number;
}

/** Datos para mostrar un material. */
export interface MaterialItem {
  id: number;
  name: string;
  rarity: number;
  icon: string | null;
}

export type UpgradeSkillKind =
  | "basic"
  | "skill"
  | "ultimate"
  | "talent"
  | "memoSkill"
  | "memoTalent";

/** Costo de subir una habilidad a un nivel. */
export interface SkillUpgradeStep {
  /** Nivel al que se llega con este paso. */
  level: number;
  /** Ascensión mínima requerida. */
  requiredAscension: number;
  /** Nivel de personaje mínimo requerido; 0 si no hay. */
  requiredLevel: number;
  materials: MaterialStack[];
}

export interface SkillUpgradeCost {
  anchor: string;
  kind: UpgradeSkillKind;
  label: string;
  maxLevel: number;
  /** steps[0] = nivel 1 (normalmente gratis), steps[n] = costo de llegar al nivel n + 1. */
  steps: SkillUpgradeStep[];
}

/** Costo de desbloquear un rastro. */
export interface TraceCost {
  anchor: string;
  /** true = rastro mayor (Point06..08), false = menor (Point09..18). */
  major: boolean;
  requiredAscension: number;
  requiredLevel: number;
  materials: MaterialStack[];
}

/** Costos de materiales de un personaje, listos para calcular. */
export interface CharacterMaterialCosts {
  /** Índice i = costo de pasar de A(i) a A(i+1); largo 6. */
  ascensions: MaterialStack[][];
  skills: SkillUpgradeCost[];
  traces: TraceCost[];
  items: Record<number, MaterialItem>;
}

/** Tabla de EXP de nivel y libros de EXP. */
export interface ExpTable {
  /** EXP para pasar de nivel a nivel + 1 (clave = nivel). */
  levelExp: Record<number, number>;
  /** Libros de EXP ordenados por EXP ascendente. */
  books: { itemId: number; exp: number }[];
  items: Record<number, MaterialItem>;
}
