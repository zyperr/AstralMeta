import { ASSET_BASE } from "../../../core/utils/assets";
import { displayName } from "../../../core/utils/character-name";
import {
  ELEMENT_FROM_API,
  ELEMENTS,
  PATH_FROM_API,
  PATHS,
} from "../../../core/utils/game.meta";
import type { TierRank } from "../../../core/utils/tier-style";
import type {
  CharacterContentStatusApi,
  ContentStatus,
  PanelCharacter,
  TierModeStatus,
  TierSegment,
  TierStatusApi,
} from "../interfaces/content-status.interface";
import { ADMIN_ROUTES } from "./admin-routes";
import { countCharacters } from "./content-status.labels";
import { TIER_MODES, tierModeByApi } from "./tier-modes";

/** Rangos de mayor a menor. */
const RANKS: readonly TierRank[] = ["SS", "S", "A", "B", "C"];

const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : DATE_FORMAT.format(date);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isTextOrNull = (value: unknown) => value === null || typeof value === "string";

function isTierStatusApi(value: unknown): value is TierStatusApi {
  return (
    isRecord(value) &&
    typeof value.mode === "string" &&
    isTextOrNull(value.patch) &&
    isTextOrNull(value.updatedAt) &&
    isRecord(value.counts) &&
    Object.values(value.counts).every((count) => Number.isInteger(count) && (count as number) >= 0)
  );
}

function isCharacterApi(value: unknown): value is CharacterContentStatusApi {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    typeof value.name === "string" &&
    typeof value.element === "string" &&
    typeof value.path === "string" &&
    typeof value.icon === "string" &&
    typeof value.has_build === "boolean" &&
    typeof value.has_summary === "boolean"
  );
}

function toSegments(counts: Record<string, number>): TierSegment[] {
  const unknown = Object.keys(counts).filter((tier) => !(RANKS as readonly string[]).includes(tier));
  return [
    ...RANKS.map((rank) => ({ tier: rank, rank, count: counts[rank] ?? 0 })),
    ...unknown.map((tier) => ({ tier, rank: null, count: counts[tier] })),
  ].filter((segment) => segment.count > 0);
}

function toTierModeStatus(api: TierStatusApi): TierModeStatus {
  const mode = tierModeByApi(api.mode);
  const segments = toSegments(api.counts);
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const patch = api.patch ? `, parche ${api.patch}` : "";
  return {
    mode: api.mode,
    label: mode?.label ?? api.mode,
    href: mode ? ADMIN_ROUTES.tierList(mode.id) : null,
    segments,
    summary: total > 0 ? `${countCharacters(total)}${patch}` : "Sin publicar",
    breakdown: segments.map((segment) => `${segment.tier}: ${segment.count}`).join(", "),
    updatedLabel: total > 0 ? formatDate(api.updatedAt) : null,
  };
}

// Un elemento o vía que la web no conoce se muestra con su valor crudo: nunca se omite el personaje.
function toPanelCharacter(api: CharacterContentStatusApi): PanelCharacter {
  const element = Object.hasOwn(ELEMENT_FROM_API, api.element)
    ? ELEMENT_FROM_API[api.element]
    : null;
  const path = Object.hasOwn(PATH_FROM_API, api.path) ? PATH_FROM_API[api.path] : null;
  const relative = api.icon !== "" && !/^https?:\/\//.test(api.icon);
  return {
    id: api.id,
    name: displayName(api.name),
    icon: relative ? `${ASSET_BASE}${api.icon}` : api.icon,
    element,
    elementLabel: element ? ELEMENTS[element].label : `Elemento desconocido (${api.element})`,
    path,
    pathLabel: path ? PATHS[path].label : `Vía desconocida (${api.path})`,
    hasBuild: api.has_build,
    hasSummary: api.has_summary,
  };
}

/** Los conocidos en el orden de la web y después los demás; null si falta o se repite alguno. */
function sortModes(tiers: TierStatusApi[]): TierStatusApi[] | null {
  const byMode = new Map(tiers.map((tier) => [tier.mode, tier]));
  if (byMode.size !== tiers.length || TIER_MODES.some((mode) => !byMode.has(mode.api))) return null;
  return [
    ...TIER_MODES.map((mode) => byMode.get(mode.api)!),
    ...tiers.filter((tier) => !tierModeByApi(tier.mode)),
  ];
}

/**
 * Convierte GET /admin/content-status en el modelo del panel. A diferencia de los adaptadores
 * públicos no descarta entradas: si no puede representar la respuesta completa devuelve null.
 */
export function toContentStatus(body: unknown): ContentStatus | null {
  if (!isRecord(body)) return null;
  const { tiers, characters } = body;
  if (!Array.isArray(tiers) || !tiers.every(isTierStatusApi)) return null;
  if (!Array.isArray(characters) || !characters.every(isCharacterApi)) return null;

  const modes = sortModes(tiers);
  if (!modes) return null;
  return {
    tiers: modes.map(toTierModeStatus),
    characters: characters.map(toPanelCharacter),
  };
}
