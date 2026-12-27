import type { TierRank } from "../../../core/utils/tier-style";
import type {
  BuildKind,
  BuildPriority,
  BuildsBody,
  MainStatSlot,
  PublishRequest,
  PublishTarget,
  SummaryBody,
  TiersBody,
} from "../interfaces/publish.interface";
import { TIER_MODES } from "./tier-modes";

// Valores que admite la API. Mantener sincronizado con los DTO de backend/src/{tiers,builds,summaries}.
export const TIER_ORDER: readonly TierRank[] = ["SS", "S", "A", "B", "C"];
export const BUILD_KINDS: readonly BuildKind[] = ["light_cone", "relic_set", "planar"];
export const BUILD_PRIORITIES: readonly BuildPriority[] = ["S", "A", "B"];
export const MAIN_STAT_SLOTS: readonly MainStatSlot[] = ["BODY", "FOOT", "NECK", "OBJECT"];

const MAX_TIER_ENTRIES = 300;
const MAX_BUILDS = 30;
const MAX_MAIN_STATS = 3;
export const MAX_SUMMARY_POINTS = 4;
const MAX_INT4 = 2147483647;
const MAX_PATCH_LENGTH = 10;
/** Al vaciar no se guarda el parche, pero la API valida su formato igualmente. */
const EMPTY_CONTENT_PATCH = "0.0";

const BAD_REQUEST = "La publicación no es válida. Recarga el editor e inténtalo de nuevo.";
const BAD_PATCH = "El parche es obligatorio y debe tener el formato 3.8.";
const BAD_TIERS = "La tier list tiene datos que no son válidos.";
const BAD_BUILD = "Hay recomendaciones que no son válidas.";
const BAD_STATS = "Las estadísticas principales no son válidas.";
const BAD_SUMMARY = "Los pros y los contras deben ser textos.";

type Fields = Record<string, unknown>;

/** Cuerpo sin el parche, con lo que hace falta para decidir si queda vacío. */
type Content<T> = { content: Omit<T, "patch">; empty: boolean } | { errors: string[] };

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_INT4;
}

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}

function parseTarget(target: unknown): PublishTarget | null {
  if (!isFields(target)) return null;
  const { kind, mode, characterId } = target;
  if (kind === "tiers") {
    const known = TIER_MODES.find((item) => item.id === mode);
    return known ? { kind, mode: known.id } : null;
  }
  if ((kind === "builds" || kind === "summary") && isId(characterId)) return { kind, characterId };
  return null;
}

function parseTiers({ entries }: Fields): Content<TiersBody> {
  if (!Array.isArray(entries)) return { errors: [BAD_TIERS] };
  if (entries.length > MAX_TIER_ENTRIES) {
    return { errors: [`La tier list admite como máximo ${MAX_TIER_ENTRIES} personajes.`] };
  }

  const parsed: TiersBody["entries"] = [];
  for (const entry of entries) {
    if (!isFields(entry)) return { errors: [BAD_TIERS] };
    const { characterId, tier, position } = entry;
    if (!isId(characterId) || !isOneOf(TIER_ORDER, tier) || !isId(position)) {
      return { errors: [BAD_TIERS] };
    }
    parsed.push({ characterId, tier, position });
  }
  return { content: { entries: parsed }, empty: parsed.length === 0 };
}

function parseBuildList(builds: unknown): BuildsBody["builds"] | string {
  if (!Array.isArray(builds)) return BAD_BUILD;
  if (builds.length > MAX_BUILDS) {
    return `Las builds admiten como máximo ${MAX_BUILDS} recomendaciones.`;
  }

  const parsed: BuildsBody["builds"] = [];
  for (const entry of builds) {
    if (!isFields(entry)) return BAD_BUILD;
    const { kind, itemId, priority, position, note = "" } = entry;
    if (
      !isOneOf(BUILD_KINDS, kind) ||
      !isId(itemId) ||
      !isOneOf(BUILD_PRIORITIES, priority) ||
      !isId(position) ||
      typeof note !== "string"
    ) {
      return BAD_BUILD;
    }
    const text = note.trim();
    parsed.push({ kind, itemId, priority, position, ...(text && { note: text }) });
  }
  return parsed;
}

function parseMainStats(mainStats: unknown): BuildsBody["mainStats"] | string {
  if (!isFields(mainStats)) return BAD_STATS;
  const parsed: BuildsBody["mainStats"] = {};
  for (const [slot, values] of Object.entries(mainStats)) {
    if (!isOneOf(MAIN_STAT_SLOTS, slot)) return BAD_STATS;
    if (values === undefined) continue;
    if (!Array.isArray(values)) return BAD_STATS;
    if (values.length > MAX_MAIN_STATS) {
      return `Cada ranura admite como máximo ${MAX_MAIN_STATS} estadísticas principales.`;
    }
    if (!values.every((value): value is string => typeof value === "string" && value !== "")) {
      return BAD_STATS;
    }
    if (values.length > 0) parsed[slot] = [...values];
  }
  return parsed;
}

function parseBuilds(body: Fields): Content<BuildsBody> {
  const builds = parseBuildList(body.builds);
  const mainStats = parseMainStats(body.mainStats);
  if (typeof builds === "string" || typeof mainStats === "string") {
    return { errors: [builds, mainStats].filter((part) => typeof part === "string") };
  }
  const empty = builds.length === 0 && Object.keys(mainStats).length === 0;
  return { content: { builds, mainStats }, empty };
}

function parseSummary({ pros, cons }: Fields): Content<SummaryBody> {
  const isTexts = (list: unknown): list is string[] =>
    Array.isArray(list) && list.every((item) => typeof item === "string");
  if (!isTexts(pros) || !isTexts(cons)) return { errors: [BAD_SUMMARY] };
  if (pros.length > MAX_SUMMARY_POINTS || cons.length > MAX_SUMMARY_POINTS) {
    return {
      errors: [
        `El resumen admite como máximo ${MAX_SUMMARY_POINTS} pros y ${MAX_SUMMARY_POINTS} contras.`,
      ],
    };
  }
  const trim = (list: string[]) => list.map((item) => item.trim());
  return {
    content: { pros: trim(pros), cons: trim(cons) },
    empty: pros.length === 0 && cons.length === 0,
  };
}

/** Cuántos envíos sin respuesta recuerda el editor. */
export const MAX_SENT_VERSIONS = 5;

function isVersion(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

const PARSERS = { tiers: parseTiers, builds: parseBuilds, summary: parseSummary };

/**
 * Comprueba lo que llega a la Server Action, que se puede invocar con un POST directo, y lo
 * reconstruye solo con los campos conocidos. Repetidos, largos y existencia los valida la API.
 */
export function parsePublishRequest(
  input: unknown,
): { ok: true; request: PublishRequest } | { ok: false; messages: string[] } {
  const invalid = { ok: false as const, messages: [BAD_REQUEST] };
  if (!isFields(input)) return invalid;
  const target = parseTarget(input.target);
  const { version, sentVersions, body } = input;
  if (!target || !isVersion(version)) return invalid;
  if (
    sentVersions !== undefined &&
    !(
      Array.isArray(sentVersions) &&
      sentVersions.length <= MAX_SENT_VERSIONS &&
      sentVersions.every(isVersion)
    )
  ) {
    return invalid;
  }
  if (!isFields(body)) return invalid;

  const parsed = PARSERS[target.kind](body);
  if ("errors" in parsed) return { ok: false, messages: parsed.errors };

  let { patch } = body;
  if (typeof patch !== "string" || patch.length > MAX_PATCH_LENGTH || !/^\d+\.\d+$/.test(patch)) {
    if (!parsed.empty) return { ok: false, messages: [BAD_PATCH] };
    patch = EMPTY_CONTENT_PATCH;
  }

  // El cuerpo salió del parser que corresponde a target.kind: TypeScript no puede relacionarlos.
  const request = {
    target,
    version,
    ...(sentVersions !== undefined && { sentVersions }),
    body: { patch, ...parsed.content },
  } as PublishRequest;
  return { ok: true, request };
}
