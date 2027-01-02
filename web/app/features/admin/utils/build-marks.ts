import type { BuildDraft, CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority } from "../interfaces/publish.interface";
import { countItems, MAX_BUILD_ITEMS, type BatchEntry } from "./build-draft";
import { BUILD_KINDS } from "./publish-request";

/** Un ítem del catálogo marcado para agregar, con la prioridad con la que entrará. */
export interface Mark {
  id: number;
  priority: BuildPriority;
}

/** Lo marcado sin agregar, por sección. Vive en el editor, no en el borrador: no se publica. */
export type Marks = Record<BuildKind, Mark[]>;

export function emptyMarks(): Marks {
  return { light_cone: [], relic_set: [], planar: [] };
}

export function countMarks(marks: Marks): number {
  return BUILD_KINDS.reduce((total, kind) => total + marks[kind].length, 0);
}

export function markOf(marks: Marks, kind: BuildKind, id: number): Mark | undefined {
  return marks[kind].find((mark) => mark.id === id);
}

/** Lugares libres de los 30, descontando lo cargado y lo marcado de las tres secciones. */
export function roomLeft(draft: BuildDraft, marks: Marks): number {
  return Math.max(0, MAX_BUILD_ITEMS - countItems(draft) - countMarks(marks));
}

/**
 * Cuántos sobran de los 30 entre lo cargado y lo marcado. Marcar nunca pasa del tope, pero deshacer un
 * "quitar" con ítems marcados sí puede: lo que se deshace vuelve siempre y lo que sobra se desmarca.
 */
export function overflow(draft: BuildDraft, marks: Marks): number {
  return Math.max(0, countItems(draft) + countMarks(marks) - MAX_BUILD_ITEMS);
}

/**
 * Marca el ítem con `priority` (al final) o, si ya estaba marcado, lo desmarca. No marca lo que ya está
 * en la build ni pasa del tope de 30; en esos casos devuelve el mismo objeto.
 */
export function toggleMark(
  marks: Marks,
  draft: BuildDraft,
  kind: BuildKind,
  id: number,
  priority: BuildPriority,
): Marks {
  if (markOf(marks, kind, id)) return { ...marks, [kind]: marks[kind].filter((mark) => mark.id !== id) };
  if (draft.items[kind].some((item) => item.id === id) || roomLeft(draft, marks) <= 0) return marks;
  return { ...marks, [kind]: [...marks[kind], { id, priority }] };
}

export function setMarkPriority(marks: Marks, kind: BuildKind, id: number, priority: BuildPriority): Marks {
  const current = markOf(marks, kind, id);
  if (!current || current.priority === priority) return marks;
  return { ...marks, [kind]: marks[kind].map((mark) => (mark.id === id ? { ...mark, priority } : mark)) };
}

export function setAllMarks(marks: Marks, kind: BuildKind, priority: BuildPriority): Marks {
  if (marks[kind].every((mark) => mark.priority === priority)) return marks;
  return { ...marks, [kind]: marks[kind].map((mark) => ({ ...mark, priority })) };
}

export function unmarkAll(marks: Marks, kind: BuildKind): Marks {
  return marks[kind].length === 0 ? marks : { ...marks, [kind]: [] };
}

/** La prioridad que comparten todas las marcas, o null si hay mezcla o ninguna. */
export function uniformPriority(list: readonly Mark[]): BuildPriority | null {
  return list.length > 0 && list.every((mark) => mark.priority === list[0].priority) ? list[0].priority : null;
}

/** Descarta las marcas de ítems que ya están en la build (p. ej. tras descartar cambios). */
export function pruneMarks(marks: Marks, draft: BuildDraft): Marks {
  let changed = false;
  const next = emptyMarks();
  for (const kind of BUILD_KINDS) {
    const inBuild = new Set(draft.items[kind].map((item) => item.id));
    next[kind] = marks[kind].filter((mark) => !inBuild.has(mark.id));
    if (next[kind].length !== marks[kind].length) changed = true;
  }
  return changed ? next : marks;
}

/** El lote para `addItems`, en el orden marcado. Lo que el catálogo ya no tiene se deja afuera. */
export function marksToEntries(marks: Marks, kind: BuildKind, catalog: readonly CatalogItem[]): BatchEntry[] {
  return marks[kind].flatMap(({ id, priority }) => {
    const item = catalog.find((candidate) => candidate.id === id);
    return item ? [{ item, priority }] : [];
  });
}
