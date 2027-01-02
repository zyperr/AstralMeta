import { normalize } from "../../../core/utils/facets";
import { PATH_FROM_API, type PathId } from "../../../core/utils/game.meta";
import type { BuildCatalog, BuildDraft, BuildItem, CatalogItem } from "../interfaces/build-draft.interface";
import type {
  BuildKind,
  BuildPriority,
  BuildsBody,
  MainStatSlot,
  PublishRequest,
} from "../interfaces/publish.interface";
import { BUILD_KINDS, BUILD_PRIORITIES, MAIN_STAT_SLOTS } from "./publish-request";
import { pointLength } from "./summary-draft";

/** Mantener sincronizado con backend/src/builds (dto y constantes). */
export const MAX_BUILD_ITEMS = 30;
export const MAX_MAIN_STATS_PER_SLOT = 3;
export const MAX_NOTE_LENGTH = 280;

/** Lista de la respuesta de la API y clave donde viene el ítem, por tipo. */
const API_LISTS: readonly { kind: BuildKind; list: string; item: string }[] = [
  { kind: "light_cone", list: "light_cones", item: "light_cone" },
  { kind: "relic_set", list: "relic_sets", item: "set" },
  { kind: "planar", list: "planars", item: "set" },
];

/** Cabeza y manos las pone la API según la pieza: no se editan. */
const AUTOMATIC_SLOTS = ["HEAD", "HAND"];

type Fields = Record<string, unknown>;

export type BuildRead = { ok: true; draft: BuildDraft } | { ok: false; reasons: string[] };

const BAD_SHAPE: BuildRead = {
  ok: false,
  reasons: ["La build guardada no tiene la estructura esperada."],
};

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTexts(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Datos guardados que la API avisa que omitió al leer: publicar los borraría (R21). */
export function omittedData(raw: unknown): string[] {
  return isFields(raw) && isTexts(raw.issues) ? raw.issues : [];
}

const rank = (priority: BuildPriority) => BUILD_PRIORITIES.indexOf(priority);

function emptyItems(): BuildDraft["items"] {
  return { light_cone: [], relic_set: [], planar: [] };
}

function emptyMainStats(): BuildDraft["mainStats"] {
  return { BODY: [], FOOT: [], NECK: [], OBJECT: [] };
}

/**
 * Lee la respuesta de GET admin/characters/:id/builds. Publicar reemplaza toda la build, así que si
 * la API informa datos que omitió (`issues`) o hay algo que el editor no puede representar, no
 * devuelve un borrador sino los motivos (R21).
 */
export function readBuildDraft(raw: unknown): BuildRead {
  if (!isFields(raw) || !isTexts(raw.issues) || !Array.isArray(raw.main_stats)) return BAD_SHAPE;
  if (raw.issues.length > 0) return { ok: false, reasons: raw.issues };
  const { patch } = raw;
  if (!(patch === null || typeof patch === "string")) return BAD_SHAPE;

  const reasons: string[] = [];
  const items = emptyItems();
  for (const { kind, list, item } of API_LISTS) {
    const entries = raw[list];
    if (!Array.isArray(entries)) return BAD_SHAPE;
    for (const entry of entries) {
      if (!isFields(entry)) return BAD_SHAPE;
      const target = entry[item];
      const { priority, note } = entry;
      if (
        !isFields(target) ||
        typeof target.id !== "number" ||
        typeof target.name !== "string" ||
        typeof target.icon !== "string" ||
        typeof priority !== "string" ||
        !(note === null || typeof note === "string")
      ) {
        return BAD_SHAPE;
      }
      const known = BUILD_PRIORITIES.find((value) => value === priority);
      if (!known) reasons.push(`${target.name} tiene una prioridad desconocida: ${priority}.`);
      if (note !== null && pointLength(note) > MAX_NOTE_LENGTH) {
        reasons.push(`La nota de ${target.name} supera los ${MAX_NOTE_LENGTH} caracteres.`);
      }
      items[kind].push({
        id: target.id,
        name: target.name,
        icon: target.icon,
        priority: known ?? "B",
        note: note ?? "",
      });
    }
  }

  const mainStats = emptyMainStats();
  for (const entry of raw.main_stats) {
    if (!isFields(entry) || typeof entry.slot !== "string" || !Array.isArray(entry.options)) {
      return BAD_SHAPE;
    }
    const types = entry.options.map((option) => (isFields(option) ? option.type : undefined));
    if (!isTexts(types)) return BAD_SHAPE;
    if (AUTOMATIC_SLOTS.includes(entry.slot)) continue;
    const slot = MAIN_STAT_SLOTS.find((known) => known === entry.slot);
    if (!slot) {
      reasons.push(`Tiene estadísticas principales en una ranura desconocida: ${entry.slot}.`);
      continue;
    }
    mainStats[slot] = types;
  }

  if (reasons.length > 0) return { ok: false, reasons };
  // La API ya las ordena S → A → B y por posición; se reordena por si acaso, sin romper empates.
  for (const kind of BUILD_KINDS) items[kind].sort((a, b) => rank(a.priority) - rank(b.priority));
  return { ok: true, draft: { patch: patch ?? "", items, mainStats } };
}

export function countItems(draft: BuildDraft): number {
  return BUILD_KINDS.reduce((total, kind) => total + draft.items[kind].length, 0);
}

/** Inserta al final de su prioridad. */
function insertByPriority(list: BuildItem[], item: BuildItem): BuildItem[] {
  const index = list.findLastIndex((current) => rank(current.priority) <= rank(item.priority));
  return [...list.slice(0, index + 1), item, ...list.slice(index + 1)];
}

function withItems(draft: BuildDraft, kind: BuildKind, list: BuildItem[]): BuildDraft {
  return { ...draft, items: { ...draft.items, [kind]: list } };
}

export function setItemPriority(
  draft: BuildDraft,
  kind: BuildKind,
  id: number,
  priority: BuildPriority,
): BuildDraft {
  const item = draft.items[kind].find((current) => current.id === id);
  if (!item || item.priority === priority) return draft;
  const rest = draft.items[kind].filter((current) => current.id !== id);
  return withItems(draft, kind, insertByPriority(rest, { ...item, priority }));
}

export function setItemNote(draft: BuildDraft, kind: BuildKind, id: number, note: string): BuildDraft {
  return withItems(
    draft,
    kind,
    draft.items[kind].map((item) => (item.id === id ? { ...item, note } : item)),
  );
}

/** Un lugar en la lista: la prioridad y el puesto (desde 0) dentro de ella. */
export interface Placement {
  priority: BuildPriority;
  index: number;
}

export interface BatchEntry {
  item: CatalogItem;
  priority: BuildPriority;
}

export function placementOf(draft: BuildDraft, kind: BuildKind, id: number): Placement | null {
  const list = draft.items[kind];
  const item = list.find((current) => current.id === id);
  if (!item) return null;
  return {
    priority: item.priority,
    index: list.filter((current) => current.priority === item.priority).indexOf(item),
  };
}

/** Inserta `item` (con la prioridad que ya trae) en el puesto pedido de esa prioridad; se acota al rango. */
function insertAt(list: BuildItem[], item: BuildItem, index: number): BuildItem[] {
  const before = list.filter((current) => rank(current.priority) < rank(item.priority)).length;
  const inPriority = list.filter((current) => current.priority === item.priority).length;
  const at = before + Math.max(0, Math.min(index, inPriority));
  return [...list.slice(0, at), item, ...list.slice(at)];
}

/**
 * Agrega un lote: cada ítem al final de su prioridad, en el orden recibido. Se saltea lo que ya está
 * (o se repite en el lote). Todo o nada: si no entra completo en los 30, no agrega ninguno.
 */
export function addItems(draft: BuildDraft, kind: BuildKind, entries: readonly BatchEntry[]): BuildDraft {
  const seen = new Set(draft.items[kind].map((item) => item.id));
  const fresh = entries.filter(({ item }) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  if (fresh.length === 0 || countItems(draft) + fresh.length > MAX_BUILD_ITEMS) return draft;
  let list = draft.items[kind];
  for (const { item, priority } of fresh) {
    list = insertByPriority(list, { id: item.id, name: item.name, icon: item.icon, priority, note: "" });
  }
  return withItems(draft, kind, list);
}

export function removeItems(draft: BuildDraft, kind: BuildKind, ids: readonly number[]): BuildDraft {
  const list = draft.items[kind].filter((item) => !ids.includes(item.id));
  return list.length === draft.items[kind].length ? draft : withItems(draft, kind, list);
}

/** Pasa varios a otra prioridad: cada uno al final de ella, en el orden de `ids`. Los que ya la tienen no se tocan. */
export function setItemsPriority(
  draft: BuildDraft,
  kind: BuildKind,
  ids: readonly number[],
  priority: BuildPriority,
): BuildDraft {
  return ids.reduce((current, id) => setItemPriority(current, kind, id, priority), draft);
}

/** Lleva un ítem a una prioridad y un puesto dentro de ella (arrastrar, teclado, deshacer). Conserva su nota. */
export function moveItemTo(draft: BuildDraft, kind: BuildKind, id: number, to: Placement): BuildDraft {
  const list = draft.items[kind];
  const item = list.find((current) => current.id === id);
  if (!item) return draft;
  const next = insertAt(
    list.filter((current) => current.id !== id),
    { ...item, priority: to.priority },
    to.index,
  );
  const same = next.every((current, index) => current.id === list[index].id && current.priority === list[index].priority);
  return same ? draft : withItems(draft, kind, next);
}

/**
 * Lo necesario para deshacer una acción sobre una lista sin pisar lo que se editó después: cada registro
 * dice qué cambió, y `applyUndo` solo revierte lo que sigue como lo dejó esa acción.
 */
export type UndoRecord =
  | { type: "add"; kind: BuildKind; added: { id: number; priority: BuildPriority }[] }
  | { type: "remove"; kind: BuildKind; removed: { item: BuildItem; index: number }[] }
  | { type: "move"; kind: BuildKind; id: number; from: Placement; to: Placement };

export function addedRecord(before: BuildDraft, after: BuildDraft, kind: BuildKind): UndoRecord | null {
  const had = new Set(before.items[kind].map((item) => item.id));
  const added = after.items[kind]
    .filter((item) => !had.has(item.id))
    .map(({ id, priority }) => ({ id, priority }));
  return added.length > 0 ? { type: "add", kind, added } : null;
}

/** Guarda cada ítem quitado con su puesto dentro de su prioridad, en el orden en que estaban. */
export function removedRecord(before: BuildDraft, kind: BuildKind, ids: readonly number[]): UndoRecord | null {
  const removed = before.items[kind]
    .filter((item) => ids.includes(item.id))
    .map((item) => ({ item, index: placementOf(before, kind, item.id)?.index ?? 0 }));
  return removed.length > 0 ? { type: "remove", kind, removed } : null;
}

export function movedRecord(before: BuildDraft, after: BuildDraft, kind: BuildKind, id: number): UndoRecord | null {
  const from = placementOf(before, kind, id);
  const to = placementOf(after, kind, id);
  if (!from || !to || (from.priority === to.priority && from.index === to.index)) return null;
  return { type: "move", kind, id, from, to };
}

export interface UndoResult {
  draft: BuildDraft;
  /** Cuántos ítems se revirtieron y cuántos se dejaron como están porque cambiaron después. */
  applied: number;
  skipped: number;
  /** Por qué no se revirtió nada: no hay lugar en los 30, o lo que cambió después lo impide. */
  reason?: "full" | "changed";
}

export function applyUndo(draft: BuildDraft, record: UndoRecord): UndoResult {
  const { kind } = record;
  if (record.type === "add") {
    // Solo se quita lo que sigue tal como se agregó: con otra prioridad o con nota ya es trabajo nuevo.
    const untouched = record.added
      .filter(({ id, priority }) => {
        const current = draft.items[kind].find((item) => item.id === id);
        return current?.priority === priority && current.note === "";
      })
      .map(({ id }) => id);
    const skipped = record.added.length - untouched.length;
    if (untouched.length === 0) return { draft, applied: 0, skipped, reason: "changed" };
    return { draft: removeItems(draft, kind, untouched), applied: untouched.length, skipped };
  }
  if (record.type === "remove") {
    const present = new Set(draft.items[kind].map((item) => item.id));
    const restorable = record.removed.filter(({ item }) => !present.has(item.id));
    const skipped = record.removed.length - restorable.length;
    if (restorable.length === 0) return { draft, applied: 0, skipped, reason: "changed" };
    if (countItems(draft) + restorable.length > MAX_BUILD_ITEMS) {
      return { draft, applied: 0, skipped: record.removed.length, reason: "full" };
    }
    let list = draft.items[kind];
    for (const { item, index } of restorable) list = insertAt(list, item, index);
    return { draft: withItems(draft, kind, list), applied: restorable.length, skipped };
  }
  const now = placementOf(draft, kind, record.id);
  if (!now || now.priority !== record.to.priority || now.index !== record.to.index) {
    return { draft, applied: 0, skipped: 1, reason: "changed" };
  }
  return { draft: moveItemTo(draft, kind, record.id, record.from), applied: 1, skipped: 0 };
}

/** Solo se cambia el orden dentro de una misma prioridad: la prioridad manda. */
export function canMove(draft: BuildDraft, kind: BuildKind, id: number, delta: -1 | 1): boolean {
  const list = draft.items[kind];
  const index = list.findIndex((item) => item.id === id);
  const neighbor = list[index + delta];
  return index !== -1 && neighbor !== undefined && neighbor.priority === list[index].priority;
}

export function moveItem(draft: BuildDraft, kind: BuildKind, id: number, delta: -1 | 1): BuildDraft {
  if (!canMove(draft, kind, id, delta)) return draft;
  const list = [...draft.items[kind]];
  const index = list.findIndex((item) => item.id === id);
  [list[index], list[index + delta]] = [list[index + delta], list[index]];
  return withItems(draft, kind, list);
}

/** Quita la estadística si estaba; si no, la agrega como la menos preferida (máximo 3). */
export function toggleMainStat(draft: BuildDraft, slot: MainStatSlot, type: string): BuildDraft {
  const current = draft.mainStats[slot];
  const next = current.includes(type)
    ? current.filter((value) => value !== type)
    : current.length < MAX_MAIN_STATS_PER_SLOT
      ? [...current, type]
      : current;
  if (next === current) return draft;
  return { ...draft, mainStats: { ...draft.mainStats, [slot]: next } };
}

export function normalizeBuild(draft: BuildDraft): BuildDraft {
  const items = emptyItems();
  for (const kind of BUILD_KINDS) {
    items[kind] = draft.items[kind].map((item) => ({ ...item, note: item.note.trim() }));
  }
  return { ...draft, items };
}

export function isBuildEmpty(draft: BuildDraft): boolean {
  return countItems(draft) === 0 && MAIN_STAT_SLOTS.every((slot) => draft.mainStats[slot].length === 0);
}

export function clearBuild(draft: BuildDraft): BuildDraft {
  return { ...draft, items: emptyItems(), mainStats: emptyMainStats() };
}

/** La primera nota que pasa del límite (ya sin espacios de los bordes, que es lo que se publica). */
export function findLongNote(draft: BuildDraft): { kind: BuildKind; id: number; name: string } | null {
  for (const kind of BUILD_KINDS) {
    const long = draft.items[kind].find((item) => pointLength(item.note.trim()) > MAX_NOTE_LENGTH);
    if (long) return { kind, id: long.id, name: long.name };
  }
  return null;
}

/** Lo que la API rechazaría, con un mensaje claro antes de publicar. */
export function buildError(draft: BuildDraft): string | null {
  const hasStats = MAIN_STAT_SLOTS.some((slot) => draft.mainStats[slot].length > 0);
  if (hasStats && countItems(draft) === 0) {
    return "Las estadísticas principales necesitan al menos un cono o set. Agregá uno o quitalas.";
  }
  const long = findLongNote(draft);
  if (long) return `La nota de ${long.name} supera los ${MAX_NOTE_LENGTH} caracteres. Acortala.`;
  return null;
}

/** Cuántos caracteres de la nota se ven en la fila plegada. */
export const NOTE_PREVIEW_LENGTH = 60;

export interface NoteSummary {
  has: boolean;
  /** La nota en una sola línea y recortada, para mostrarla bajo el nombre. */
  line: string;
  /** Caracteres que se publican (sin espacios de los bordes). */
  length: number;
  over: boolean;
  excess: number;
}

/** Lo que la fila muestra de una nota plegada, a partir del mismo valor del borrador. */
export function noteSummary(note: string): NoteSummary {
  const text = note.trim();
  const length = pointLength(text);
  const chars = [...text.replace(/\s+/g, " ")];
  const line =
    chars.length > NOTE_PREVIEW_LENGTH ? `${chars.slice(0, NOTE_PREVIEW_LENGTH).join("")}…` : chars.join("");
  return {
    has: text.length > 0,
    line,
    length,
    over: length > MAX_NOTE_LENGTH,
    excess: Math.max(0, length - MAX_NOTE_LENGTH),
  };
}

export function toBuildsRequest(characterId: number, draft: BuildDraft, version: string): PublishRequest {
  const builds: BuildsBody["builds"] = BUILD_KINDS.flatMap((kind) =>
    draft.items[kind].map(({ id, priority, note }, index) => {
      const text = note.trim();
      return { kind, itemId: id, priority, position: index + 1, ...(text && { note: text }) };
    }),
  );
  const mainStats: BuildsBody["mainStats"] = {};
  for (const slot of MAIN_STAT_SLOTS) {
    if (draft.mainStats[slot].length > 0) mainStats[slot] = draft.mainStats[slot];
  }
  return {
    target: { kind: "builds", characterId },
    version,
    body: { patch: draft.patch, builds, mainStats },
  };
}

function readCatalogPage(body: unknown): Fields[] | null {
  if (!isFields(body) || !Array.isArray(body.data) || !body.data.every(isFields)) return null;
  return body.data;
}

function readCatalogItem(entry: Fields, path: PathId | null): CatalogItem | null {
  const { id, name, icon } = entry;
  if (typeof id !== "number" || typeof name !== "string" || typeof icon !== "string") return null;
  return { id, name, icon, path };
}

/** Respuesta de GET light-cones. Una vía desconocida no se filtra: queda visible en "todas". */
export function parseLightCones(body: unknown): CatalogItem[] | null {
  const entries = readCatalogPage(body);
  if (!entries) return null;
  const cones: CatalogItem[] = [];
  for (const entry of entries) {
    const path = typeof entry.path === "string" ? (PATH_FROM_API[entry.path] ?? null) : null;
    const cone = readCatalogItem(entry, path);
    if (!cone) return null;
    cones.push(cone);
  }
  return cones;
}

/** Respuesta de GET relics/sets, separada en sets de caverna y ornamentos planetarios. */
export function parseRelicSets(body: unknown): Pick<BuildCatalog, "relic_set" | "planar"> | null {
  const entries = readCatalogPage(body);
  if (!entries) return null;
  const sets: Pick<BuildCatalog, "relic_set" | "planar"> = { relic_set: [], planar: [] };
  for (const entry of entries) {
    const set = readCatalogItem(entry, null);
    if (!set || typeof entry.is_planar !== "boolean") return null;
    sets[entry.is_planar ? "planar" : "relic_set"].push(set);
  }
  return sets;
}

/** Ítems que coinciden con la búsqueda (sin tildes), de la vía pedida y que no están agregados. */
export function searchCatalog(
  items: readonly CatalogItem[],
  query: string,
  path: PathId | null,
  added: ReadonlySet<number>,
): CatalogItem[] {
  const q = normalize(query.trim());
  return items.filter(
    (item) =>
      !added.has(item.id) &&
      (path === null || item.path === path) &&
      (!q || normalize(item.name).includes(q)),
  );
}
