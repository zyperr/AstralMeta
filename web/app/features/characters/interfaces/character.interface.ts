import type { ElementId, PathId, Rarity, RelicSlot } from "../../../core/utils/game.meta";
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

/**
 * Item de GET /characters: CharacterBasic más uses_energy.
 * Mantener sincronizado con CharacterService.getFilteredAndPaginated (backend/src/characters).
 */
export interface CharacterListItemApi extends CharacterBasic {
  /** Falso si la definitiva usa otro recurso. Falta en respuestas viejas o en caché (equivale a true). */
  uses_energy?: boolean;
}

export interface PaginatedCharacters {
  data: CharacterListItemApi[];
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
  /** Energía necesaria para la definitiva (o su coste, si usesEnergy es falso). */
  energy: number | null;
  /** Falso si la definitiva usa otro recurso (Acheron, Feixiao…). */
  usesEnergy: boolean;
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
  /** Datos de combate. Faltan en backends viejos y son null si el sync no los pudo cargar. */
  energy_gain?: number | null;
  break_main?: number | null;
  break_all?: number | null;
  break_adjacent?: number | null;
  sp_cost?: number | null;
  sp_gain?: number | null;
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
 * Point09..18 rastros menores, Point19..20 habilidad y talento del mnemoduende (vía Recuerdo),
 * Point22 Habilidad de Exultación (solo algunos personajes).
 */
export interface SkillTreeApi {
  id: number;
  anchor: string;
  max_level: number;
  pre_points: number[];
  icon: string | null;
  levels: SkillTreeLevelApi[];
  /** Nombre del rastro. Puede faltar en backends viejos, igual que desc y params. */
  name?: string | null;
  /** Descripción con placeholders (#1[i]%…); vacía o null en los rastros menores. */
  desc?: string | null;
  /** Una fila por nivel (los rastros solo usan la primera). */
  params?: number[][];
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

import type { CharacterMaterialCosts } from "../../../core/utils/character-materials";
export type {
  CharacterMaterialCosts,
  ExpTable,
  MaterialItem,
  MaterialStack,
  ProgressionExpApi,
  SkillUpgradeCost,
  SkillUpgradeStep,
  TraceCost,
  UpgradeSkillKind,
} from "../../../core/utils/character-materials";

/**
 * Impacto de un bonus de set sobre un stat.
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface StatImpactApi {
  type: string;
  stat: string | null;
  kind: "percent_of_base" | "percent_points" | "element_damage" | "flat" | "unknown";
  value: number;
  percent: number | null;
  base: number | null;
  gained: number | null;
  applies: boolean | null;
  /** Solo en element_damage ("Quantum"…). */
  element?: string;
}

/**
 * Cono de luz recomendado. Las rutas icon/preview/portrait son RELATIVAS (se resuelven con ASSET_BASE).
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface BuildLightConeEntryApi {
  priority: string;
  position: number;
  note: string | null;
  light_cone: {
    id: number;
    name: string;
    rarity: number;
    path: string;
    icon: string;
    preview: string;
    portrait: string;
    stats_lv80: { hp: number; atk: number; def: number } | null;
  };
}

/**
 * Pieza de un set (una por ranura). El icono es una ruta RELATIVA.
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts
 */
export interface BuildSetPieceApi {
  slot: string;
  name: string;
  icon: string;
  rarity: number;
}

/**
 * Set de reliquias u ornamento planetario recomendado. El icono es una ruta RELATIVA.
 * impact.four es [] si el 4 piezas es condicional y null en ornamentos planetarios.
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface BuildSetEntryApi {
  priority: string;
  position: number;
  note: string | null;
  set: {
    id: number;
    name: string;
    icon: string;
    desc_two: string;
    desc_four: string | null;
    is_planar: boolean;
    /** Piezas por ranura; puede venir incompleto, [] o faltar en backends viejos. */
    pieces?: BuildSetPieceApi[];
  };
  impact: { two: StatImpactApi[]; four: StatImpactApi[] | null };
}

/**
 * Una estadística principal posible de una ranura (valor a +15, pieza 5★) con su impacto calculado.
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface BuildMainStatOptionApi {
  /** Property del juego ("CriticalChanceBase", "QuantumAddedRatio"…). */
  type: string;
  name: string;
  is_percent: boolean;
  /** Fracción (0.324 = 32,4 %) si is_percent; valor plano si no. */
  value_at_15: number;
  impact: StatImpactApi;
}

/**
 * Estadísticas principales recomendadas de una ranura: alternativas equivalentes (máx. 3, en orden).
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface BuildMainStatApi {
  slot: string;
  options: BuildMainStatOptionApi[];
}

/**
 * Builds recomendadas de GET /characters/:id (campo `builds`).
 * Mantener sincronizado con backend/src/builds/utils/build-groups.ts y build-impact.ts.
 */
export interface CharacterBuildsApi {
  basis: {
    level: number;
    character: { hp: number; atk: number; def: number; spd: number } | null;
    light_cone_id: number | null;
    light_cone: { hp: number; atk: number; def: number } | null;
  };
  light_cones: BuildLightConeEntryApi[];
  relic_sets: BuildSetEntryApi[];
  planars: BuildSetEntryApi[];
  /** Principal por ranura (HEAD…OBJECT). Puede faltar en respuestas antiguas o venir vacío. */
  main_stats?: BuildMainStatApi[] | null;
  /** Parche de la build ("3.8"). Puede faltar en respuestas antiguas. */
  patch?: string | null;
}

/**
 * Resumen curado (campo `summary` de GET /characters/:id).
 * Mantener sincronizado con backend/src/summaries/summaries.service.ts.
 */
export interface CharacterSummaryApi {
  pros: string[];
  cons: string[];
  patch: string;
  updated_at: string;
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
  /** Builds recomendadas. Puede faltar en respuestas antiguas. */
  builds?: CharacterBuildsApi | null;
  /** Pros, contras y parche. Puede faltar en backends viejos (equivale a null). */
  summary?: CharacterSummaryApi | null;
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

/** Lo que una habilidad da, rompe y gasta en combate. */
export interface SkillCombat {
  energyGain: number | null;
  breakMain: number;
  breakAll: number;
  breakAdjacent: number;
  spCost: number | null;
  spGain: number | null;
}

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
  /** Null si la API no trae datos de combate. */
  combat: SkillCombat | null;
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

export type BuildPriority = "S" | "A" | "B";

export interface BuildImpact {
  kind: "percent_of_base" | "percent_points" | "element_damage" | "flat" | "unknown";
  stat: string | null;
  percent: number | null;
  base: number | null;
  gained: number | null;
  applies: boolean | null;
  element: ElementId | null;
}

export interface BuildLightCone {
  priority: BuildPriority;
  note: string | null;
  id: number;
  name: string;
  rarity: Rarity;
  path: PathId;
  /** URL completa. */
  icon: string;
  /** Retrato vertical (URL completa); "" si la API no lo trae. */
  portrait: string;
  /** Estadísticas a nivel 80; null si la API no las trae. */
  stats: { hp: number; atk: number; def: number } | null;
}

export interface BuildSetBonus {
  desc: string;
  impacts: BuildImpact[];
}

export interface BuildSetPiece {
  slot: RelicSlot;
  name: string;
  /** URL completa. */
  icon: string;
  /** null si la API trae una rareza no reconocida. */
  rarity: Rarity | null;
}

export interface BuildSet {
  priority: BuildPriority;
  note: string | null;
  id: number;
  name: string;
  /** URL completa. */
  icon: string;
  /** Piezas del set, una por ranura; [] si la API no las trae. */
  pieces: BuildSetPiece[];
  twoPiece: BuildSetBonus;
  /** null en ornamentos planetarios y en sets sin bonus de 4 piezas. impacts [] = efecto condicional. */
  fourPiece: BuildSetBonus | null;
}

/** Una estadística principal posible de una ranura (modelo interno). */
export interface BuildMainStatOption {
  /** Property del juego; define la abreviatura. */
  type: string;
  /** Nombre completo en español. */
  name: string;
  isPercent: boolean;
  /** Fracción (0.324 = 32,4 %) si isPercent; valor plano si no. */
  valueAt15: number;
  impact: BuildImpact;
}

/** Estadísticas principales recomendadas de una ranura: alternativas equivalentes, en orden (modelo interno). */
export interface BuildMainStat {
  slot: RelicSlot;
  /** Al menos una opción. */
  options: BuildMainStatOption[];
}

/** Builds recomendadas listas para la pantalla (modelo interno). */
export interface CharacterBuilds {
  level: number;
  /** Nombre del cono sobre el que se calcularon los bonus; null si no hubo. */
  basisLightConeName: string | null;
  /** true si la API trajo las estadísticas base del personaje (sin ellas no se muestra la línea de base). */
  hasCharacterStats: boolean;
  lightCones: BuildLightCone[];
  relicSets: BuildSet[];
  planars: BuildSet[];
  /** Principal por ranura en orden HEAD…OBJECT; [] si la API no la trae. */
  mainStats: BuildMainStat[];
  /** Parche de la build; null si la API no lo trae. */
  patch: string | null;
}

/** Resumen curado del personaje (modelo interno). Trae al menos un pro o un contra. */
export interface CharacterSummary {
  pros: string[];
  cons: string[];
  /** null si la API no lo trae. */
  patch: string | null;
}

/** Pieza de la build principal que se muestra como ícono en la tarjeta Resumen. */
export interface SummaryIcon {
  kind: "lightCone" | "relicSet" | "planar";
  /** Etiqueta accesible ("Cono de luz"…). */
  label: string;
  name: string;
  /** URL completa; "" si la API no trae el ícono. */
  icon: string;
  /** Piezas del set que se equipan; null en el cono de luz. */
  pieces: 4 | 2 | null;
}

/** Contenido de la tarjeta Resumen (modelo interno). */
export interface SummaryCardData {
  icons: SummaryIcon[];
  pros: string[];
  cons: string[];
  /** El más reciente entre la build mostrada y los pros y contras; null si no hay. */
  patch: string | null;
}

/** Rastro mayor listo para la pantalla (modelo interno). */
export interface MajorTrace {
  id: number;
  name: string;
  /** Descripción con los marcadores del juego, salvo {NICKNAME}, ya resuelto. */
  desc: string;
  params: number[];
  icon: string;
  /** Ascensión que lo desbloquea; null si no tiene requisito. */
  requiredAscension: number | null;
}

/** Suma de los rastros menores de una misma propiedad (modelo interno). */
export interface TraceBonus {
  /** Property del juego ("AttackAddedRatio", "SpeedDelta"…). */
  type: string;
  label: string;
  icon: string;
  /** Fracción (0.28 = 28 %) si isPercent; valor plano si no. */
  total: number;
  isPercent: boolean;
}

/** Rastros de un set (normal o mejorado). */
export interface CharacterTraces {
  major: MajorTrace[];
  bonuses: TraceBonus[];
  /** Cantidad de rastros menores incluidos en las sumas. */
  minorCount: number;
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
  /** Rastros del set normal; null si la API no los trae. */
  traces: CharacterTraces | null;
  /** Rastros de la versión mejorada; null si el personaje no la tiene. */
  enhancedTraces: CharacterTraces | null;
  /** Eidolones 1..6 ordenados por rango; [] si la API no los trae. */
  eidolons: CharacterEidolon[];
  /** Costos de materiales de ascensión, habilidades y rastros. */
  materialCosts: CharacterMaterialCosts;
  /** Builds recomendadas; null si el personaje aún no tiene. */
  builds: CharacterBuilds | null;
  /** Pros, contras y parche; null si el personaje aún no tiene. */
  summary: CharacterSummary | null;
}
