/** Modos de juego en los que se publica una tier list. */
export const TIER_MODES = ['MOC', 'PURE_FICTION', 'APOCALYPTIC_SHADOW'] as const;
export type TierMode = (typeof TIER_MODES)[number];

/** Tiers de mejor a peor. */
export const TIER_RANKS = ['SS', 'S', 'A', 'B', 'C'] as const;
export type TierRank = (typeof TIER_RANKS)[number];
