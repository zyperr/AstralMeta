import { apiGet } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import type { TierMode, TierModeListApi } from "../interfaces/tier-list.interface";
import { toTierModes } from "../utils/tier-list.adapter";

/**
 * Tier list de los tres modos de juego. Se pide una vez y todo el filtrado ocurre en el navegador.
 * Corre en el servidor; el resultado se guarda una hora y además se invalida al cambiar los tiers.
 */
export async function getTierModes(): Promise<TierMode[]> {
  const api = await apiGet<TierModeListApi[]>(
    "tiers",
    CACHE_TAGS.tiers,
    "Error al pedir la tier list",
  );
  return toTierModes(api);
}
