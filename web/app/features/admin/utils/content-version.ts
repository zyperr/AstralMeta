import { createHash } from "node:crypto";
import type { PublishRequest, PublishTarget } from "../interfaces/publish.interface";
import { BUILD_KINDS, BUILD_PRIORITIES, MAIN_STAT_SLOTS, TIER_ORDER } from "./publish-request";
import { TIER_MODES } from "./tier-modes";

/*
 * Forma canónica de lo editable de un contenido: el mismo texto para la respuesta de la API y para
 * el cuerpo que se publica. Deja fuera fechas, nombres e imágenes, para que un sync no sea un
 * conflicto, y conserva los valores desconocidos, para que un cambio en ellos sí lo sea.
 */

type Fields = Record<string, unknown>;

interface Tiers {
  patch: string | null;
  entries: { id: number; tier: string; position: number }[];
}

interface Builds {
  patch: string | null;
  builds: { kind: string; id: number; priority: string; position: number; note: string | null }[];
  mainStats: [slot: string, types: string[]][];
}

interface Summary {
  patch: string | null;
  pros: string[];
  cons: string[];
}

/** Orden de `known`; lo desconocido va al final, por texto. */
function byKnownOrder(known: readonly string[], a: string, b: string): number {
  const rank = (value: string) => {
    const index = known.indexOf(value);
    return index === -1 ? known.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}

// Las posiciones pueden tener huecos: solo cuenta el orden que producen.
function tiersText({ patch, entries }: Tiers): string {
  const sorted = [...entries].sort(
    (a, b) => byKnownOrder(TIER_ORDER, a.tier, b.tier) || a.position - b.position || a.id - b.id,
  );
  const tiers = [...new Set(sorted.map((entry) => entry.tier))].map((tier) => [
    tier,
    sorted.filter((entry) => entry.tier === tier).map((entry) => entry.id),
  ]);
  return JSON.stringify({ patch: entries.length === 0 ? null : patch, tiers });
}

function buildsText({ patch, builds, mainStats }: Builds): string {
  const sorted = [...builds].sort(
    (a, b) =>
      byKnownOrder(BUILD_PRIORITIES, a.priority, b.priority) ||
      a.position - b.position ||
      a.id - b.id,
  );
  const lists = BUILD_KINDS.map((kind) =>
    sorted
      .filter((item) => item.kind === kind)
      .map((item) => [item.id, item.priority, item.note || null]),
  );
  const stats = mainStats
    .filter(([, types]) => types.length > 0)
    .sort(([a], [b]) => byKnownOrder(MAIN_STAT_SLOTS, a, b));
  const empty = builds.length === 0 && stats.length === 0;
  return JSON.stringify({ patch: empty ? null : patch, lists, mainStats: stats });
}

function summaryText({ patch, pros, cons }: Summary): string {
  const empty = pros.length === 0 && cons.length === 0;
  return JSON.stringify({ patch: empty ? null : patch, pros, cons });
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPatchValue(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isTexts(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readTiers(raw: unknown, mode: string): Tiers | null {
  const list = Array.isArray(raw) ? raw.find((item) => isFields(item) && item.mode === mode) : raw;
  if (!isFields(list) || list.mode !== mode) return null;
  if (!isPatchValue(list.patch) || !Array.isArray(list.entries)) return null;

  const entries: Tiers["entries"] = [];
  for (const entry of list.entries) {
    if (!isFields(entry) || !isFields(entry.character)) return null;
    const { tier, position } = entry;
    const { id } = entry.character;
    if (typeof tier !== "string" || typeof position !== "number" || typeof id !== "number") {
      return null;
    }
    entries.push({ id, tier, position });
  }
  return { patch: list.patch, entries };
}

/** Lista de la respuesta de builds y clave donde viene el ítem, por tipo. */
const BUILD_LISTS = [
  { kind: "light_cone", list: "light_cones", item: "light_cone" },
  { kind: "relic_set", list: "relic_sets", item: "set" },
  { kind: "planar", list: "planars", item: "set" },
] as const;

function readBuilds(raw: unknown): Builds | null {
  // GET characters/:id lo trae en `builds`; el PUT lo devuelve suelto.
  const source = isFields(raw) && "builds" in raw ? raw.builds : raw;
  if (!isFields(source) || !isPatchValue(source.patch) || !Array.isArray(source.main_stats)) {
    return null;
  }

  const builds: Builds["builds"] = [];
  for (const { kind, list, item } of BUILD_LISTS) {
    const entries = source[list];
    if (!Array.isArray(entries)) return null;
    for (const entry of entries) {
      if (!isFields(entry)) return null;
      const target = entry[item];
      const { priority, position, note } = entry;
      if (
        !isFields(target) ||
        typeof target.id !== "number" ||
        typeof priority !== "string" ||
        typeof position !== "number" ||
        !(note === null || typeof note === "string")
      ) {
        return null;
      }
      builds.push({ kind, id: target.id, priority, position, note });
    }
  }

  const mainStats: Builds["mainStats"] = [];
  for (const entry of source.main_stats) {
    if (!isFields(entry) || typeof entry.slot !== "string" || !Array.isArray(entry.options)) {
      return null;
    }
    const types = entry.options.map((option) => (isFields(option) ? option.type : undefined));
    if (!isTexts(types)) return null;
    // Cabeza y manos las pone la API: no se editan.
    if (entry.slot !== "HEAD" && entry.slot !== "HAND") mainStats.push([entry.slot, types]);
  }
  return { patch: source.patch, builds, mainStats };
}

function readSummary(raw: unknown): Summary | null {
  if (!isFields(raw) || !("summary" in raw)) return null;
  const { summary } = raw;
  if (summary === null) return { patch: null, pros: [], cons: [] };
  if (!isFields(summary)) return null;
  const { patch, pros, cons } = summary;
  if (typeof patch !== "string" || !isTexts(pros) || !isTexts(cons)) return null;
  return { patch, pros, cons };
}

/**
 * Desde una respuesta de la API: GET tiers?mode= o su PUT, GET characters/:id o el PUT de builds
 * o de resumen. Null si la estructura no es la esperada.
 */
export function canonicalFromApi(target: PublishTarget, raw: unknown): string | null {
  switch (target.kind) {
    case "tiers": {
      const mode = TIER_MODES.find((item) => item.id === target.mode);
      const tiers = mode ? readTiers(raw, mode.api) : null;
      return tiers && tiersText(tiers);
    }
    case "builds": {
      const builds = readBuilds(raw);
      return builds && buildsText(builds);
    }
    case "summary": {
      const summary = readSummary(raw);
      return summary && summaryText(summary);
    }
  }
}

/** Desde un pedido ya validado por parsePublishRequest. */
export function canonicalFromBody(request: PublishRequest): string {
  if ("entries" in request.body) {
    const { patch, entries } = request.body;
    return tiersText({
      patch,
      entries: entries.map(({ characterId, tier, position }) => ({
        id: characterId,
        tier,
        position,
      })),
    });
  }
  if ("builds" in request.body) {
    const { patch, builds, mainStats } = request.body;
    return buildsText({
      patch,
      builds: builds.map(({ kind, itemId, priority, position, note }) => ({
        kind,
        id: itemId,
        priority,
        position,
        note: note ?? null,
      })),
      mainStats: Object.entries(mainStats),
    });
  }
  return summaryText(request.body);
}

export function contentVersion(canonical: string): string {
  return createHash("sha256").update(canonical).digest("hex");
}
