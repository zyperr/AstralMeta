import type { TierRank } from "../../../core/utils/tier-style";

/** Borrador de la tier list de un modo: ids por tier, en el orden de pantalla. */
export interface TierDraft {
  patch: string;
  tiers: Record<TierRank, number[]>;
}

/** O el borrador completo o los motivos por los que el editor no puede mostrar los datos. */
export type TierDraftResult = { ok: true; draft: TierDraft } | { ok: false; problems: string[] };

export interface TierPlace {
  tier: TierRank;
  /** Desde 0 dentro del tier. */
  index: number;
  /** Personajes del tier. */
  count: number;
}
