/* Lógica pura del editor de tier list: ninguna función modifica su entrada. */
import { buildSearchIndex, matchesQuery } from "../../../core/utils/catalog-filters";
import { displayName } from "../../../core/utils/character-name";
import { one, type SearchParams } from "../../../core/utils/search-params";
import { MODE_META, MODE_ORDER, type TierModeId } from "../../../core/utils/tier-modes";
import type { TierRank } from "../../../core/utils/tier-style";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { PublishRequest } from "../interfaces/publish.interface";
import type { TierDraft, TierDraftResult, TierPlace } from "../interfaces/tier-editor.interface";
import { TIER_ORDER } from "./publish-request";

const BAD_STRUCTURE = "La respuesta de la tier list no tiene la estructura esperada.";

export function parseMode(params: SearchParams): TierModeId {
  const mode = one(params.modo);
  return MODE_ORDER.find((id) => id === mode) ?? MODE_ORDER[0];
}

function emptyTiers(): Record<TierRank, number[]> {
  return { SS: [], S: [], A: [], B: [], C: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Convierte la tier list sin filtrar de la API en el borrador. Como publicar la reemplaza entera,
 * no omite nada: ante cualquier dato que no puede representar devuelve los problemas.
 */
export function toTierDraft(
  raw: unknown,
  characters: readonly PanelCharacter[],
  mode: TierModeId,
): TierDraftResult {
  if (!isRecord(raw) || !Array.isArray(raw.entries)) return { ok: false, problems: [BAD_STRUCTURE] };

  const problems = new Set<string>();
  const expected = MODE_META[mode].api;
  if (raw.mode !== expected) {
    problems.add(`La respuesta es del modo “${String(raw.mode)}” y se esperaba “${expected}”.`);
  }
  const { patch } = raw;
  if (patch !== null && typeof patch !== "string") problems.add("El parche recibido no es un texto.");

  const names = new Map(characters.map((item) => [item.id, item.name]));
  const seen = new Set<number>();
  const found: { id: number; tier: TierRank; position: number }[] = [];

  raw.entries.forEach((entry: unknown, index) => {
    const where = `La entrada ${index + 1} de la tier list`;
    if (!isRecord(entry)) {
      problems.add(`${where} no tiene la estructura esperada.`);
      return;
    }
    const source = entry.character;
    if (!isRecord(source) || !Number.isInteger(source.id)) {
      problems.add(`${where} no identifica a un personaje.`);
      return;
    }

    const id = source.id as number;
    const known = names.get(id);
    const name = known ?? (typeof source.name === "string" ? displayName(source.name) : "");
    const label = name ? `${name} (ID ${id})` : `Personaje con ID ${id}`;
    const tier = TIER_ORDER.find((rank) => rank === entry.tier);
    const { position } = entry;
    const validPosition = typeof position === "number" && Number.isFinite(position);

    if (!tier) problems.add(`${label}: el tier “${String(entry.tier)}” no se reconoce.`);
    if (known === undefined) problems.add(`${label}: no está en la lista de personajes.`);
    if (!validPosition) problems.add(`${label}: la posición “${String(position)}” no es válida.`);
    if (seen.has(id)) problems.add(`${label}: aparece más de una vez.`);
    seen.add(id);
    if (tier && validPosition) found.push({ id, tier, position });
  });

  if (problems.size > 0) return { ok: false, problems: [...problems] };

  found.sort((a, b) => a.position - b.position || a.id - b.id);
  const tiers = emptyTiers();
  for (const { id, tier } of found) tiers[tier].push(id);
  return { ok: true, draft: { patch: typeof patch === "string" ? patch : "", tiers } };
}

export function findPlace(draft: TierDraft, id: number): TierPlace | null {
  for (const tier of TIER_ORDER) {
    const index = draft.tiers[tier].indexOf(id);
    if (index !== -1) return { tier, index, count: draft.tiers[tier].length };
  }
  return null;
}

function withTiers(draft: TierDraft, changes: Partial<TierDraft["tiers"]>): TierDraft {
  return { ...draft, tiers: { ...draft.tiers, ...changes } };
}

/** Al final del tier. Quien ya está ubicado se queda donde está. */
export function addTo(draft: TierDraft, id: number, tier: TierRank): TierDraft {
  if (findPlace(draft, id)) return draft;
  return withTiers(draft, { [tier]: [...draft.tiers[tier], id] });
}

export function removeFrom(draft: TierDraft, id: number): TierDraft {
  const place = findPlace(draft, id);
  if (!place) return draft;
  return withTiers(draft, { [place.tier]: draft.tiers[place.tier].filter((item) => item !== id) });
}

/** Al final del tier nuevo; el mismo tier no cambia nada. */
export function moveToTier(draft: TierDraft, id: number, tier: TierRank): TierDraft {
  const place = findPlace(draft, id);
  if (!place || place.tier === tier) return draft;
  return addTo(removeFrom(draft, id), id, tier);
}

/** Adelanta (-1) o atrasa (1) un puesto dentro del tier; en los extremos no cambia nada. */
export function shift(draft: TierDraft, id: number, delta: -1 | 1): TierDraft {
  const place = findPlace(draft, id);
  if (!place) return draft;
  const target = place.index + delta;
  if (target < 0 || target >= place.count) return draft;
  const ids = [...draft.tiers[place.tier]];
  ids.splice(place.index, 1);
  ids.splice(target, 0, id);
  return withTiers(draft, { [place.tier]: ids });
}

export function isEmptyTierDraft(draft: TierDraft): boolean {
  return TIER_ORDER.every((tier) => draft.tiers[tier].length === 0);
}

export function clearTiers(draft: TierDraft): TierDraft {
  return { ...draft, tiers: { SS: [], S: [], A: [], B: [], C: [] } };
}

export function unassigned(
  characters: readonly PanelCharacter[],
  draft: TierDraft,
): PanelCharacter[] {
  const assigned = new Set(TIER_ORDER.flatMap((tier) => draft.tiers[tier]));
  return characters.filter((item) => !assigned.has(item.id));
}

/** Por nombre, sin distinguir acentos ni mayúsculas. */
export function searchCharacters(
  characters: readonly PanelCharacter[],
  query: string,
): PanelCharacter[] {
  const index = buildSearchIndex(characters, (item) => item.name);
  return characters.filter((item) => matchesQuery(index.get(item), query));
}

/** Retrato que recibe el foco al salir `id`: el siguiente, si no el anterior, si no ninguno. */
export function nextFocusId(ids: readonly number[], id: number): number | null {
  const index = ids.indexOf(id);
  if (index === -1) return null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}

export function toTiersRequest(
  mode: TierModeId,
  draft: TierDraft,
  version: string,
): PublishRequest {
  const entries = TIER_ORDER.flatMap((tier) =>
    draft.tiers[tier].map((characterId, index) => ({ characterId, tier, position: index + 1 })),
  );
  return { target: { kind: "tiers", mode }, version, body: { patch: draft.patch, entries } };
}
