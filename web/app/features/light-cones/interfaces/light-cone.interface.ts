export type PathId =
  | "destruction"
  | "hunt"
  | "erudition"
  | "harmony"
  | "nihility"
  | "preservation"
  | "abundance"
  | "remembrance";

export type Rarity = 3 | 4 | 5;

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

export interface LightCone {
  id: string;
  name: string;
  rarity: Rarity;
  path: PathId;
  source: LightConeSource;
  /** Personaje del que es cono de firma, si aplica. */
  signatureOf?: string;
  /** URL del arte. Si falta, se dibuja un arte provisional. */
  image?: string;
  /** Estadísticas base a nivel 80. */
  stats: { hp: number; atk: number; def: number };
  passive: LightConePassive;
  bonuses: BonusTag[];
  carriers: LightConeCarrier[];
  /** Porcentaje de uso en equipos, de 0 a 100. */
  pickRate: number;
}

export interface LightConeCatalog {
  patch: string;
  items: LightCone[];
}
