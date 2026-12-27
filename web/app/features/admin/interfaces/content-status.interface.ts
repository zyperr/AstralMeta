import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { TierRank } from "../../../core/utils/tier-style";

// Respuesta de GET /admin/content-status. Mantener sincronizado con
// backend/src/contentStatus/content-status.service.ts y backend/src/contentStatus/utils/tier-status.ts.

export interface TierStatusApi {
  /** 'MOC' | 'PURE_FICTION' | 'APOCALYPTIC_SHADOW' */
  mode: string;
  patch: string | null;
  /** Fecha ISO de la última actualización. */
  updatedAt: string | null;
  /** Personajes por tier ('SS' | 'S' | 'A' | 'B' | 'C'). */
  counts: Record<string, number>;
}

export interface CharacterContentStatusApi {
  id: number;
  name: string;
  rarity: number;
  element: string;
  path: string;
  icon: string;
  has_build: boolean;
  has_summary: boolean;
}

export interface ContentStatusApi {
  tiers: TierStatusApi[];
  characters: CharacterContentStatusApi[];
}

export interface TierSegment {
  /** Valor tal como llega de la API. */
  tier: string;
  /** Null si la web no reconoce el tier. */
  rank: TierRank | null;
  count: number;
}

export interface TierModeStatus {
  /** Valor tal como llega de la API. */
  mode: string;
  label: string;
  /** Null si el modo no tiene editor. */
  href: string | null;
  /** Solo los tiers con personajes, de SS a C y después los no reconocidos. */
  segments: TierSegment[];
  /** "38 personajes, parche 3.8" o "Sin publicar". */
  summary: string;
  /** Desglose en texto, para no depender del color; vacío si no hay personajes. */
  breakdown: string;
  /** Fecha formateada en el servidor, o null si no hay datos. */
  updatedLabel: string | null;
}

/** Lo que necesita un retrato del panel. */
export interface FaceCharacter {
  name: string;
  /** URL completa; vacía si la API no la trae. */
  icon: string;
  element: ElementId | null;
  elementLabel: string;
  path: PathId | null;
  pathLabel: string;
}

export interface PanelCharacter extends FaceCharacter {
  id: number;
  hasBuild: boolean;
  hasSummary: boolean;
}

export interface ContentStatus {
  tiers: TierModeStatus[];
  characters: PanelCharacter[];
}

export type PendingFilter = "todos" | "sin-build" | "sin-resumen";

export interface ContentFilters {
  query: string;
  pending: PendingFilter;
}
