import { MODE_META, MODE_ORDER, type TierModeId } from "../../../core/utils/tier-modes";

export interface TierMode {
  id: TierModeId;
  label: string;
  /** Valor que usa la API. */
  api: string;
}

/** Los `id` coinciden con `?modo=` de la tier list pública. */
export const TIER_MODES: readonly TierMode[] = MODE_ORDER.map((id) => ({
  id,
  label: MODE_META[id].label,
  api: MODE_META[id].api,
}));

export function tierModeByApi(api: string): TierMode | undefined {
  return TIER_MODES.find((mode) => mode.api === api);
}
