import type { BonusTag, LightConeSource } from "../interfaces/light-cone.interface";

export const SOURCE_LABEL: Record<LightConeSource, string> = {
  exclusive: "Exclusivo",
  gacha: "Gacha",
  shop: "Tienda",
  event: "Evento",
};

export const BONUS_LABEL: Record<BonusTag, string> = {
  crit_rate: "Prob. CRIT",
  crit_dmg: "Daño CRIT",
  err: "Recuperación de energía",
  dmg: "Daño",
  spd: "Velocidad",
  break: "Efecto de ruptura",
  ehr: "Prob. de efecto",
};

export const BONUS_ORDER: BonusTag[] = [
  "crit_rate",
  "crit_dmg",
  "dmg",
  "err",
  "spd",
  "break",
  "ehr",
];

/** Topes de referencia (cono de 5★ a nivel 80) para dibujar las barras de estadísticas. */
export const STAT_CAP = { hp: 1270, atk: 635, def: 606 } as const;

export const initials = (name: string) =>
  name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
