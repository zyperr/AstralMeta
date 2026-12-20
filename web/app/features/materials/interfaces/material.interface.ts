import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { MaterialGroup, MaterialRarity } from "../../../core/utils/material.meta";

export type { MaterialGroup, MaterialRarity };

/** Tipos de dominio donde se consiguen los materiales. */
export type DomainType =
  | "CALYX_GOLDEN"
  | "CALYX_CRIMSON"
  | "ECHO_OF_WAR"
  | "STAGNANT_SHADOW"
  | "CAVERN"
  | "SIMULATED_UNIVERSE";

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
  /**
   * true si el material se consigue en el Universo Simulado. Puede faltar en respuestas viejas.
   * Mantener sincronizado con backend/src/items/items.service.ts.
   */
  simulatedUniverse?: boolean;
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
 * `locations`, `stages`, `icon` y `enemies` pueden faltar en respuestas viejas.
 * Los mundos del Universo Simulado (SIMULATED_UNIVERSE) no tienen `stages` ni `locations`, y su
 * rango de Equilibrio (0 / null) no es un dato real.
 */
export interface MaterialDomainApi {
  id: number;
  name: string;
  type: string;
  locations?: DomainLocationApi[];
  minWorldLevel: number;
  maxWorldLevel: number | null;
  stages?: DomainStageApi[];
  /** URL absoluta (Cloudinary); hoy solo la tienen los mundos del Universo Simulado. */
  icon?: string | null;
  /** Enemigos del dominio, con el mismo formato que los del material. */
  enemies?: MaterialEnemyApi[];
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

/**
 * Personaje que usa este material en sus ascensiones (parte de GET /items/:id).
 * Mantener sincronizado con backend/src/items/items.service.ts.
 */
export interface MaterialCharacterApi {
  id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  icon: string | null;
  alt_icon?: string | null;
}

/** GET /items/:id: el material más sus dominios, enemigos y personajes. */
export interface MaterialDetailApi extends MaterialApi {
  domains: MaterialDomainApi[];
  enemies: MaterialEnemyApi[];
  characters?: MaterialCharacterApi[];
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
  /** true si el material se consigue en el Universo Simulado. */
  simulatedUniverse: boolean;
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
  /** Primer icono no nulo del grupo (por id ascendente); null si ninguno lo trae. */
  icon: string | null;
  /** Enemigos de todos los ids agrupados, sin repetir id y con las formas agrupadas. */
  enemies: MaterialEnemy[];
  /**
   * Número de mundo del Universo Simulado ("Universo Simulado: Mundo 9" -> 9). null en los demás
   * tipos de dominio o si el nombre no trae el número.
   */
  world: number | null;
  /**
   * Cuántas tarjetas de `MaterialDetail.enemies` (los que sueltan el material) coinciden con algún
   * enemigo de este dominio. Solo se calcula para SIMULATED_UNIVERSE; 0 en el resto.
   */
  droppingEnemies: number;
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

/** Una forma tal como viene de la API, ya adaptada (antes de agrupar). */
export interface MaterialEnemyForm {
  id: number;
  /** Nombre original, con sufijos como "(error)" o ": Final". */
  name: string;
  /** URL de la imagen; si falta, se dibuja un marcador. */
  icon: string | null;
  rank: EnemyRank;
  weaknesses: ElementId[];
  resistances: EnemyResistance[];
  /** Párrafos ya limpios de etiquetas del juego. */
  description: string[];
}

/** Conjunto distinto de debilidades/resistencias dentro de un grupo, con las formas que lo tienen. */
export interface EnemyFormSet {
  /** Nombres originales sin repetir, por id ascendente. */
  forms: string[];
  weaknesses: ElementId[];
  resistances: EnemyResistance[];
}

/** Enemigo de la pantalla: agrupa las formas (error, intacto, inicio/final…) de un mismo enemigo. */
export interface MaterialEnemy {
  /** El id más bajo de las formas agrupadas. */
  id: number;
  /** Ids de Dimbreath agrupados, ordenados. */
  ids: number[];
  /** Nombre base, sin sufijos de forma. */
  name: string;
  /** Nombres originales distintos, por id ascendente. */
  forms: string[];
  /** URL de la imagen; si falta, se dibuja un marcador. */
  icon: string | null;
  /** El más alto del grupo. */
  rank: EnemyRank;
  /** Si no varían: las de todas las formas; si varían: las comunes a las formas con datos. */
  weaknesses: ElementId[];
  weaknessesVary: boolean;
  /** Si no varían: las de todas las formas con datos; si varían: []. */
  resistances: EnemyResistance[];
  resistancesVary: boolean;
  /** Solo con algo si weaknessesVary || resistancesVary; si no, []. */
  formSets: EnemyFormSet[];
  /** Párrafos ya limpios de etiquetas del juego. */
  description: string[];
  /**
   * Mundos del Universo Simulado donde aparece este enemigo, ascendentes y sin repetir.
   * [] si no aparece en ninguno.
   */
  worlds: number[];
}

/** Personaje que usa el material en sus ascensiones. */
export interface MaterialCharacter {
  id: number;
  name: string;
  rarity: 4 | 5;
  path: PathId;
  element: ElementId;
  icon: string | null;
  altIcon: string | null;
}

export interface MaterialDetail extends Material {
  domainGroups: MaterialDomainGroup[];
  enemies: MaterialEnemy[];
  characters: MaterialCharacter[];
}

/** Filtros del catálogo. Se reflejan en la URL (?q=&grupo=&rareza=&universo=simulado). */
export interface MaterialFilters {
  query: string;
  group: MaterialGroup | null;
  rarity: MaterialRarity | null;
  /** Solo los materiales que se consiguen en el Universo Simulado. */
  simulatedUniverse: boolean;
}
