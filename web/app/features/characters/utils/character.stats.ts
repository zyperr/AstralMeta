import type { BaseStats, PromotionStats, StatGrowth } from "../interfaces/character.interface";

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 80;

const BOUNDARY_LEVELS = [20, 30, 40, 50, 60, 70];

function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));
}

/** Niveles donde se puede elegir ver el personaje antes o después de ascender. */
export function isAscensionBoundary(level: number): boolean {
  return BOUNDARY_LEVELS.includes(level);
}

/** Ascensión (0..6) que corresponde al nivel; en un nivel límite, `ascended` suma 1. */
export function getAscension(level: number, ascended: boolean): number {
  const lv = clampLevel(level);
  const tier = Math.min(6, Math.max(0, Math.ceil((lv - 20) / 10)));
  return isAscensionBoundary(lv) && ascended ? tier + 1 : tier;
}

/** Nivel máximo alcanzable con una ascensión dada. */
export function getLevelCap(ascension: number): number {
  return 20 + 10 * ascension;
}

function statAt(growth: StatGrowth, level: number): number {
  return growth.base + growth.step * (level - 1);
}

/** Stats base exactos (sin redondear) a un nivel. Devuelve null si no hay promoción para esa ascensión. */
export function calcBaseStats(
  promotions: PromotionStats[],
  level: number,
  ascended: boolean,
): BaseStats | null {
  const lv = clampLevel(level);
  const ascension = getAscension(lv, ascended);
  const promotion = promotions.find((p) => p.ascension === ascension);
  if (!promotion) return null;
  return {
    hp: statAt(promotion.hp, lv),
    atk: statAt(promotion.atk, lv),
    def: statAt(promotion.def, lv),
    spd: statAt(promotion.spd, lv),
  };
}

/** El juego trunca los decimales (511.56 se ve 511). */
export function formatStat(value: number): string {
  return String(Math.floor(value));
}
