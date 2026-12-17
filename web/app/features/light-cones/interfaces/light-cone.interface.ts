import type { PathId, Rarity } from "../../../core/utils/game.meta";

export type LightConeSource = "exclusive" | "gacha" | "shop" | "event";

export type BonusTag =
  | "crit_rate"
  | "crit_dmg"
  | "err"
  | "dmg"
  | "spd"
  | "break"
  | "ehr";

/** Nivel de superposición (S1 a S5). */
export type Superimposition = 1 | 2 | 3 | 4 | 5;

export interface LightConePassive {
  name: string;
  /** Texto con marcadores {0}, {1}… que se reemplazan por values[n][superposición - 1]. */
  template: string;
  /** Por cada marcador, un arreglo con 5 valores ya formateados (S1 a S5). */
  values: string[][];
  /** Términos del texto que se resaltan (estados, efectos). */
  keywords?: string[];
}

export interface LightConeCarrier {
  name: string;
  note: string;
  /** Mejor opción para este cono. */
  bis?: boolean;
}

/** Lo que usa la pantalla (modelo interno). Se arma desde LightConeApi con un adaptador. */
export interface LightCone {
  id: string;
  name: string;
  rarity: Rarity;
  path: PathId;
  /** Cómo se obtiene. La API aún no lo trae: si falta, no se muestra. */
  source?: LightConeSource;
  /** Personaje del que es cono de firma, si aplica. */
  signatureOf?: string;
  /** URL del arte. Si falta, se dibuja un arte provisional. */
  image?: string;
  /** Estadísticas base a nivel 80. */
  stats: { hp: number; atk: number; def: number };
  passive: LightConePassive;
  /** Bonificaciones que otorga. Puede ser una lista vacía. */
  bonuses: BonusTag[];
  /** Mejores portadores. Puede ser una lista vacía. */
  carriers: LightConeCarrier[];
  /** Porcentaje de uso en equipos, de 0 a 100. La API aún no lo trae: si falta, no se muestra. */
  pickRate?: number;
}

/**
 * Pasiva del cono tal como viene en la columna jsonb `superimpositions`
 * (light_cone_ranks.json). `params` tiene un arreglo por superposición (S1 a S5);
 * en cada uno, la posición n corresponde al marcador #n+1[i] de `desc`.
 * Si el cono no tenía datos, la columna llega como objeto vacío {}.
 */
export interface LightConeSuperimpositionsApi {
  id: string;
  skill: string;
  desc: string;
  params: number[][];
  properties: unknown[][];
}

/**
 * Un cono de luz tal como lo devuelve GET /light-cones (entidad LightCones del backend).
 * Mantener sincronizado con backend/src/lightCones/lightCone.entity.ts.
 */
export interface LightConeApi {
  id: number;
  name: string;
  rarity: number;
  path: string;
  desc: string;
  icon: string;
  preview: string;
  portrait: string;
  skillName: string | null;
  skillDesc: string | null;
  superimpositions: Partial<LightConeSuperimpositionsApi>;
  /** Formato por confirmar con el JSON real de light_cone_promotions. */
  promotions: Record<string, unknown>;
}

/** Respuesta paginada del backend (backend/src/interfaces/pagination). */
export interface PaginatedResult<T> {
  data: T[];
  meta: { total: number; page: number; last_page: number };
}

export interface LightConeCatalog {
  patch: string;
  items: LightCone[];
}

export type LightConeSort = "rarity" | "pick" | "name";

/** Filtros del catálogo. Se reflejan en la URL (?q=&via=&rareza=&bonificacion=&orden=). */
export interface LightConeFilters {
  query: string;
  path: PathId | null;
  rarity: Rarity | null;
  bonus: BonusTag | null;
  sort: LightConeSort;
}
