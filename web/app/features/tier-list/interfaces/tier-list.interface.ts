import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { TierModeId } from "../../../core/utils/tier-modes";
import type { TierRank } from "../../../core/utils/tier-style";

/** Personaje dentro de una entrada de la tier list. `icon` y `preview` ya son URLs completas de StarRailRes. */
export interface TierCharacterSummaryApi {
  id: number;
  name: string;
  rarity: number;
  element: string;
  path: string;
  icon: string;
  preview: string;
}

/** Una posición de la tier list. */
export interface TierEntryApi {
  /** 'SS' | 'S' | 'A' | 'B' | 'C' */
  tier: string;
  position: number;
  character: TierCharacterSummaryApi;
}

/** Tier list de un modo de juego. */
export interface TierModeListApi {
  /** 'MOC' | 'PURE_FICTION' | 'APOCALYPTIC_SHADOW' */
  mode: string;
  patch: string | null;
  /** Fecha ISO de la última actualización. */
  updatedAt: string | null;
  entries: TierEntryApi[];
}

// TierEntryApi y TierModeListApi se mantienen sincronizadas con
// backend/src/tiers/utils/tier-groups.ts (respuesta de GET /tiers).

export type { TierModeId, TierRank };

/** Personaje tal como se pinta en la tier list. */
export interface TierCharacter {
  id: number;
  name: string;
  rarity: 4 | 5;
  element: ElementId;
  path: PathId;
  icon: string;
}

export interface TierRow {
  tier: TierRank;
  characters: TierCharacter[];
}

export interface TierMode {
  id: TierModeId;
  patch: string | null;
  updatedAt: string | null;
  /** Fecha formateada en el servidor, p. ej. "22 de diciembre de 2026". */
  updatedLabel: string | null;
  /** Siempre las cinco filas, de SS a C. */
  rows: TierRow[];
}

export interface TierListFilters {
  mode: TierModeId;
  element: ElementId | null;
  path: PathId | null;
}
