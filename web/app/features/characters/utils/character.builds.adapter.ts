import { ASSET_BASE } from "../../../core/utils/assets";
import {
  ELEMENT_FROM_API,
  PATH_FROM_API,
  type Rarity,
  type RelicSlot,
} from "../../../core/utils/game.meta";
import type {
  BuildImpact,
  BuildLightCone,
  BuildLightConeEntryApi,
  BuildMainStat,
  BuildMainStatApi,
  BuildMainStatOption,
  BuildMainStatOptionApi,
  BuildPriority,
  BuildSet,
  BuildSetEntryApi,
  BuildSetPiece,
  BuildSetPieceApi,
  CharacterBuilds,
  CharacterBuildsApi,
  StatImpactApi,
} from "../interfaces/character.interface";

const PRIORITIES: readonly BuildPriority[] = ["S", "A", "B"];
const IMPACT_KINDS: readonly BuildImpact["kind"][] = [
  "percent_of_base",
  "percent_points",
  "element_damage",
  "flat",
  "unknown",
];

const isPriority = (value: unknown): value is BuildPriority =>
  PRIORITIES.includes(value as BuildPriority);

const isRarity = (value: unknown): value is Rarity =>
  value === 3 || value === 4 || value === 5;

const RELIC_SLOTS: readonly RelicSlot[] = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];

const isRelicSlot = (value: unknown): value is RelicSlot =>
  RELIC_SLOTS.includes(value as RelicSlot);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const toNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function toOptionalText(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed === "" ? null : trimmed;
}

function toAssetUrl(path: string | null | undefined): string {
  return path ? `${ASSET_BASE}${path}` : "";
}

function toImpact(api: StatImpactApi): BuildImpact {
  const kind = IMPACT_KINDS.includes(api.kind) ? api.kind : "unknown";
  return {
    kind,
    stat: typeof api.stat === "string" ? api.stat : null,
    percent: toNumber(api.percent),
    base: toNumber(api.base),
    gained: toNumber(api.gained),
    applies: typeof api.applies === "boolean" ? api.applies : null,
    element: (api.element && ELEMENT_FROM_API[api.element]) || null,
  };
}

function toImpacts(list: StatImpactApi[] | null | undefined): BuildImpact[] {
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).map(toImpact);
}

function toLightCone(entry: BuildLightConeEntryApi): BuildLightCone | null {
  const cone = entry?.light_cone;
  if (!isRecord(cone)) return null;
  if (!isPriority(entry.priority)) {
    console.warn(`Cono recomendado omitido (${cone.id}): prioridad "${entry.priority}" no reconocida`);
    return null;
  }
  const path = PATH_FROM_API[cone.path];
  if (!path || !isRarity(cone.rarity)) {
    console.warn(
      `Cono recomendado omitido (${cone.id}): vía "${cone.path}", rareza ${cone.rarity}`,
    );
    return null;
  }
  const stats = isRecord(cone.stats_lv80) ? cone.stats_lv80 : null;
  const hp = toNumber(stats?.hp);
  const atk = toNumber(stats?.atk);
  const def = toNumber(stats?.def);
  return {
    priority: entry.priority,
    note: toOptionalText(entry.note),
    id: cone.id,
    name: cone.name,
    rarity: cone.rarity,
    path,
    icon: toAssetUrl(cone.icon),
    portrait: toAssetUrl(cone.portrait),
    stats: hp !== null && atk !== null && def !== null ? { hp, atk, def } : null,
  };
}

function toPiece(api: BuildSetPieceApi): BuildSetPiece | null {
  if (!isRecord(api) || !isRelicSlot(api.slot)) return null;
  if (typeof api.name !== "string" || api.name.trim() === "") return null;
  return {
    slot: api.slot,
    name: api.name,
    icon: toAssetUrl(api.icon),
    rarity: isRarity(api.rarity) ? api.rarity : null,
  };
}

function toPieces(list: BuildSetPieceApi[] | null | undefined): BuildSetPiece[] {
  if (!Array.isArray(list)) return [];
  return list.map(toPiece).filter((piece): piece is BuildSetPiece => piece !== null);
}

function toSet(entry: BuildSetEntryApi): BuildSet | null {
  const set = entry?.set;
  if (!isRecord(set)) return null;
  if (!isPriority(entry.priority)) {
    console.warn(`Set recomendado omitido (${set.id}): prioridad "${entry.priority}" no reconocida`);
    return null;
  }
  const hasFour = !set.is_planar && typeof set.desc_four === "string" && set.desc_four !== "";
  return {
    priority: entry.priority,
    note: toOptionalText(entry.note),
    id: set.id,
    name: set.name,
    icon: toAssetUrl(set.icon),
    pieces: toPieces(set.pieces),
    twoPiece: { desc: set.desc_two ?? "", impacts: toImpacts(entry.impact?.two) },
    fourPiece: hasFour
      ? { desc: set.desc_four as string, impacts: toImpacts(entry.impact?.four) }
      : null,
  };
}

function toMainStatOption(
  api: BuildMainStatOptionApi,
  slot: RelicSlot,
): BuildMainStatOption | null {
  if (!isRecord(api)) return null;
  const valueAt15 = toNumber(api.value_at_15);
  if (valueAt15 === null || typeof api.type !== "string") {
    console.warn(`Estadística principal omitida (${slot}): valor a +15 no numérico o tipo ausente`);
    return null;
  }
  const name = typeof api.name === "string" ? api.name.trim() : "";
  return {
    type: api.type,
    name: name === "" ? api.type : name,
    isPercent: api.is_percent === true,
    valueAt15,
    impact: toImpact(isRecord(api.impact) ? api.impact : ({ kind: "unknown" } as StatImpactApi)),
  };
}

/** Acepta la forma anterior de la API (la opción viaja en la propia entrada, sin `options`). */
function optionsOf(api: BuildMainStatApi): BuildMainStatOptionApi[] {
  if (Array.isArray(api.options)) return api.options;
  const legacy = api as unknown as BuildMainStatOptionApi;
  return typeof legacy.type === "string" ? [legacy] : [];
}

function toMainStat(api: BuildMainStatApi): BuildMainStat | null {
  if (!isRecord(api)) return null;
  if (!isRelicSlot(api.slot)) {
    console.warn(`Estadística principal omitida: ranura "${api.slot}" no reconocida`);
    return null;
  }
  const slot = api.slot;
  const options = compact(optionsOf(api).map((option) => toMainStatOption(option, slot)));
  if (options.length === 0) {
    console.warn(`Estadística principal omitida (${slot}): sin opciones válidas`);
    return null;
  }
  return { slot, options };
}

function toMainStats(list: BuildMainStatApi[] | null | undefined): BuildMainStat[] {
  if (!Array.isArray(list)) return [];
  return compact(list.map(toMainStat));
}

function compact<T>(items: (T | null)[]): T[] {
  return items.filter((item): item is T => item !== null);
}

/**
 * Convierte el campo `builds` de GET /characters/:id en el modelo de la pantalla.
 * Devuelve null si falta o si no queda ninguna recomendación válida.
 * Conserva el orden de la API y descarta (con aviso) lo que no se reconoce.
 */
export function toCharacterBuilds(
  api: CharacterBuildsApi | null | undefined,
): CharacterBuilds | null {
  if (!isRecord(api)) return null;

  const lightCones = compact((api.light_cones ?? []).map(toLightCone));
  const relicSets = compact((api.relic_sets ?? []).map(toSet));
  const planars = compact((api.planars ?? []).map(toSet));
  if (lightCones.length + relicSets.length + planars.length === 0) return null;

  const basisId = api.basis?.light_cone_id ?? null;
  const basisCone = basisId === null ? undefined : lightCones.find((cone) => cone.id === basisId);

  return {
    level: api.basis?.level ?? 80,
    basisLightConeName: basisCone?.name ?? null,
    hasCharacterStats: Boolean(api.basis?.character),
    lightCones,
    relicSets,
    planars,
    mainStats: toMainStats(api.main_stats),
    patch: toOptionalText(api.patch),
  };
}
