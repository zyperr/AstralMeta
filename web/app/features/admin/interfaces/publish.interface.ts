import type { TierRank } from "../../../core/utils/tier-style";
import type { TierModeId } from "../../../core/utils/tier-modes";
export type { TierModeId };
export type BuildKind = "light_cone" | "relic_set" | "planar";
export type BuildPriority = "S" | "A" | "B";
export type MainStatSlot = "BODY" | "FOOT" | "NECK" | "OBJECT";
export interface TiersBody { patch: string; entries: { characterId: number; tier: TierRank; position: number }[] }
export interface BuildsBody { patch: string; builds: { kind: BuildKind; itemId: number; priority: BuildPriority; position: number; note?: string }[]; mainStats: Partial<Record<MainStatSlot, string[]>> }
export interface SummaryBody { patch: string; pros: string[]; cons: string[] }
export type PublishTarget = { kind: "tiers"; mode: TierModeId } | { kind: "builds"; characterId: number } | { kind: "summary"; characterId: number };
/** `version` es la que devolvió loadEditableContent al abrir el editor o el último "published". */
export type PublishRequest = {
  /** Lo que este editor envió sin saber si se guardó: encontrarlo guardado no es un conflicto. */
  sentVersions?: string[];
} & (
  | { target: Extract<PublishTarget, { kind: "tiers" }>; version: string; body: TiersBody }
  | { target: Extract<PublishTarget, { kind: "builds" }>; version: string; body: BuildsBody }
  | { target: Extract<PublishTarget, { kind: "summary" }>; version: string; body: SummaryBody }
);
export type PublishResult =
  | { status: "published"; version: string }
  | { status: "expired" } | { status: "forbidden" } | { status: "conflict" }
  | { status: "invalid"; messages: string[] }
  | { status: "unavailable" }   // no se envió nada
  | { status: "uncertain"; version?: string };    // se envió y no se sabe si se guardó; version es la de lo enviado
