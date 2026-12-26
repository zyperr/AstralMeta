import { TIER_MODES, TIER_RANKS } from '../../tiers/tier.constants.js';
import type { TierMode, TierRank } from '../../tiers/tier.constants.js';

/** Fila de `character_tiers` agregada por modo, tier y parche. */
export interface TierGroupRow {
  mode: TierMode;
  tier: TierRank;
  patch: string;
  count: number;
  updated_at: Date;
}

/** Estado de la tier list de un modo. */
export interface TierStatus {
  mode: TierMode;
  patch: string | null;
  updatedAt: string | null;
  counts: Record<TierRank, number>;
}

/**
 * Una entrada por modo, con todos los tiers. El parche y la fecha salen del grupo
 * actualizado más recientemente, como en `groupTierRows`.
 */
export function buildTierStatus(groups: TierGroupRow[]): TierStatus[] {
  return TIER_MODES.map((mode) => {
    const counts = Object.fromEntries(
      TIER_RANKS.map((tier) => [tier, 0]),
    ) as Record<TierRank, number>;
    let newest: TierGroupRow | null = null;

    for (const group of groups) {
      if (group.mode !== mode) continue;
      counts[group.tier] += group.count;
      if (!newest || group.updated_at.getTime() > newest.updated_at.getTime()) {
        newest = group;
      }
    }

    return {
      mode,
      patch: newest?.patch ?? null,
      updatedAt: newest?.updated_at.toISOString() ?? null,
      counts,
    };
  });
}
