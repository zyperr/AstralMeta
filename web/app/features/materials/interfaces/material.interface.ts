import type { ElementId } from "../../../core/utils/game.meta";
import type { MaterialGroup, MaterialRarity } from "../../../core/utils/material.meta";

export type { MaterialGroup, MaterialRarity };

/** Tipos de dominio donde se consiguen los materiales. */
export type DomainType =
  | "CALYX_GOLDEN"
  | "CALYX_CRIMSON"
  | "ECHO_OF_WAR"
  | "STAGNANT_SHADOW"
  | "CAVERN";

/**
 * Un material tal como lo devuelve GET /items/materials y GET /items/:id.
 * Mantener sincronizado con backend/src/items/items.service.ts.
 */
export interface MaterialApi {
  id: number;
  name: string;
  type: string;
  subType: string | null;
  rarity: number;
  /** URL absoluta. */
  icon: string | null;
  comeFrom: string[];
  /** Texto crudo del juego, con etiquetas (<unbreak>, <color=…>) y saltos de línea. */
  description: string | null;
}

/** Ubicación de un dominio en el juego (mundo y zona). */
export interface DomainLocationApi {
  world: string;
  area: string;
}

/** Dificultad de un dominio (parte de GET /items/:id). */
export interface DomainStageApi {
  difficulty: number;
  worldLevel: number;
  enemyLevel: number;
  staminaCost: number;
}

/**
 * Dominio que otorga el material (parte de GET /items/:id).
 * Mantener sincronizado con backend/src/items/items.service.ts.
 * `minWorldLevel` / `maxWorldLevel` son el rango de Nivel de Equilibrio en que ESTE material
 * cae en el dominio (no el del dominio). El campo `location` está deprecado (siempre null): no se usa.
 * `locations` y `stages` pueden faltar en respuestas viejas.
 */
export interface MaterialDomainApi {
  id: number;
  name: string;
  type: string;
  locations?: DomainLocationApi[];
  minWorldLevel: number;
  maxWorldLevel: number | null;
  stages?: DomainStageApi[];
}

/**
 * Enemigo que suelta el material (parte de GET /items/:id).
 * Mantener sincronizado con backend/src/items/items.service.ts.
 * Los campos nuevos pueden faltar en respuestas viejas.
 */
export interface MaterialEnemyApi {
  id: number;
  name: string;
  /** URL absoluta (static.wikia.nocookie.net). */
  icon?: string | null;
  /** NORMAL, ELITE, BOSS o BIG_BOSS. */
  rank?: string;
  /** Elementos de la API: Physical, Fire, Ice, Thunder, Wind, Quantum, Imaginary. */
  weaknesses?: string[];
  /** Elemento → resistencia (0.2 = 20 %). */
  resistances?: Record<string, number> | null;
  /** Texto crudo del juego, con etiquetas y saltos de línea. */
  description?: string | null;
}

/** GET /items/:id: el material más sus dominios y enemigos. */
export interface MaterialDetailApi extends MaterialApi {
  domains: MaterialDomainApi[];
  enemies: MaterialEnemyApi[];
}

/** Respuesta paginada del backend (backend/src/interfaces/pagination). */
export interface PaginatedMaterials {
  data: MaterialApi[];
  meta: { total: number; page: number; last_page: number };
}

/** Lo que usa la pantalla (modelo interno). Se arma desde MaterialApi con un adaptador. */
export interface Material {
  id: number;
  name: string;
  group: MaterialGroup;
  rarity: MaterialRarity;
  /** URL del icono; si falta, se dibuja un marcador. */
  icon: string | null;
  comeFrom: string[];
  /** Texto crudo del juego; se limpia al mostrarlo con gameTextToParagraphs. */
  description: string | null;
}

export interface DomainLocation {
  world: string;
  area: string;
}

export interface DomainStage {
  difficulty: number;
  worldLevel: number;
  enemyLevel: number;
  staminaCost: number;
  /** true si ESTE material cae en esta dificultad (según el rango de Nivel de Equilibrio del material). */
  dropsMaterial: boolean;
}

/** Dominio de la pantalla: agrupa los IDs de Dimbreath que comparten nombre. */
export interface MaterialDomain {
  /** Clave estable: el id más bajo del grupo. */
  key: number;
  ids: number[];
  name: string;
  /** Unión sin duplicados de las ubicaciones, ordenadas por mundo y zona. */
  locations: DomainLocation[];
  /** Rango de Nivel de Equilibrio en que el material cae en el dominio. */
  minWorldLevel: number;
  maxWorldLevel: number | null;
  /** Ordenadas por dificultad ascendente. */
  stages: DomainStage[];
  /** true si los IDs agrupados difieren en dificultades o rango; se usan los del id más bajo. */
  varies: boolean;
  /** Cálices: el costo de Poder trazacaminos es por oleada. */
  staminaPerWave: boolean;
}

/** Dominios del mismo tipo (Cáliz, Eco de la guerra…), en el orden de DOMAIN_ORDER. */
export interface MaterialDomainGroup {
  type: DomainType;
  domains: MaterialDomain[];
}

export type EnemyRank = "NORMAL" | "ELITE" | "BOSS" | "BIG_BOSS";

export interface EnemyResistance {
  element: ElementId;
  /** Tal cual lo trae la API (0.2 = 20 %). */
  value: number;
}

export interface MaterialEnemy {
  /** El id más bajo de las variantes idénticas que se agrupan. */
  id: number;
  /** Ids de Dimbreath agrupados (ordenados); varias variantes del mismo enemigo comparten ficha. */
  ids: number[];
  name: string;
  /** URL de la imagen; si falta, se dibuja un marcador. */
  icon: string | null;
  rank: EnemyRank;
  weaknesses: ElementId[];
  resistances: EnemyResistance[];
  /** Párrafos ya limpios de etiquetas del juego. */
  description: string[];
}

export interface MaterialDetail extends Material {
  domainGroups: MaterialDomainGroup[];
  enemies: MaterialEnemy[];
}

/** Filtros del catálogo. Se reflejan en la URL (?q=&grupo=&rareza=). */
export interface MaterialFilters {
  query: string;
  group: MaterialGroup | null;
  rarity: MaterialRarity | null;
}
