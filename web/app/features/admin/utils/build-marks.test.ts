import { describe, expect, it } from "vitest";
import type { BuildDraft, BuildItem, CatalogItem } from "../interfaces/build-draft.interface";
import { applyUndo, MAX_BUILD_ITEMS, removedRecord, removeItems } from "./build-draft";
import {
  countMarks,
  emptyMarks,
  markOf,
  marksToEntries,
  overflow,
  pruneMarks,
  roomLeft,
  setAllMarks,
  setMarkPriority,
  toggleMark,
  uniformPriority,
  unmarkAll,
  type Marks,
} from "./build-marks";

const item = (id: number, priority: BuildItem["priority"] = "S"): BuildItem => ({
  id,
  name: `Ítem ${id}`,
  icon: "",
  priority,
  note: "",
});

function draftOf(counts: { light_cone?: number; relic_set?: number; planar?: number } = {}): BuildDraft {
  const list = (n = 0, from = 1) => Array.from({ length: n }, (_, index) => item(from + index));
  return {
    patch: "3.2",
    items: { light_cone: list(counts.light_cone), relic_set: list(counts.relic_set), planar: list(counts.planar) },
    mainStats: { BODY: [], FOOT: [], NECK: [], OBJECT: [] },
  };
}

const draft = draftOf({ light_cone: 2 }); // ids 1 y 2 ya están en conos

describe("marcas", () => {
  it("deshacer un quitar con ítems marcados devuelve todo y dice cuántas marcas sobran", () => {
    const full = draftOf({ light_cone: MAX_BUILD_ITEMS - 1 });
    const record = removedRecord(full, "light_cone", [1, 2]);
    const removed = removeItems(full, "light_cone", [1, 2]);
    let marks = emptyMarks();
    for (const id of [50, 51, 52]) marks = toggleMark(marks, removed, "planar", id, "A");
    expect(overflow(removed, marks)).toBe(0);
    const undone = applyUndo(removed, record!);
    expect(undone.applied).toBe(2);
    expect(undone.draft).toEqual(full);
    expect(overflow(undone.draft, marks)).toBe(2);
    expect(roomLeft(undone.draft, marks)).toBe(0);
    marks = toggleMark(toggleMark(marks, undone.draft, "planar", 50, "A"), undone.draft, "planar", 51, "A");
    expect(overflow(undone.draft, marks)).toBe(0);
  });

  it("empieza vacío y cuenta las de las tres secciones", () => {
    const marks = emptyMarks();
    expect(countMarks(marks)).toBe(0);
    const some = toggleMark(toggleMark(marks, draft, "light_cone", 10, "S"), draft, "planar", 5, "B");
    expect(countMarks(some)).toBe(2);
  });

  it("marcar agrega con la prioridad por defecto, al final, sin tocar el original", () => {
    const marks = emptyMarks();
    const a = toggleMark(marks, draft, "light_cone", 10, "A");
    const b = toggleMark(a, draft, "light_cone", 11, "S");
    expect(marks.light_cone).toEqual([]);
    expect(b.light_cone).toEqual([
      { id: 10, priority: "A" },
      { id: 11, priority: "S" },
    ]);
    expect(markOf(b, "light_cone", 11)).toEqual({ id: 11, priority: "S" });
    expect(markOf(b, "planar", 11)).toBeUndefined();
  });

  it("tocar otra vez lo desmarca", () => {
    const a = toggleMark(emptyMarks(), draft, "light_cone", 10, "A");
    expect(toggleMark(a, draft, "light_cone", 10, "S").light_cone).toEqual([]);
  });

  it("no marca lo que ya está en la build", () => {
    const marks = emptyMarks();
    expect(toggleMark(marks, draft, "light_cone", 1, "S")).toBe(marks);
    expect(toggleMark(marks, draft, "planar", 1, "S").planar).toEqual([{ id: 1, priority: "S" }]);
  });

  it("cada ítem cambia de prioridad por su cuenta", () => {
    let marks = toggleMark(emptyMarks(), draft, "light_cone", 10, "S");
    marks = toggleMark(marks, draft, "light_cone", 11, "S");
    marks = setMarkPriority(marks, "light_cone", 11, "B");
    expect(marks.light_cone).toEqual([
      { id: 10, priority: "S" },
      { id: 11, priority: "B" },
    ]);
    expect(setMarkPriority(marks, "light_cone", 99, "A")).toBe(marks);
  });

  it("todos a una prioridad, solo en su sección", () => {
    let marks = toggleMark(emptyMarks(), draft, "light_cone", 10, "S");
    marks = toggleMark(marks, draft, "light_cone", 11, "B");
    marks = toggleMark(marks, draft, "planar", 7, "B");
    const all = setAllMarks(marks, "light_cone", "A");
    expect(all.light_cone.map((mark) => mark.priority)).toEqual(["A", "A"]);
    expect(all.planar).toBe(marks.planar);
    expect(uniformPriority(all.light_cone)).toBe("A");
    expect(uniformPriority(marks.light_cone)).toBeNull();
    expect(uniformPriority([])).toBeNull();
  });

  it("desmarcar todo vacía una sección", () => {
    let marks = toggleMark(emptyMarks(), draft, "light_cone", 10, "S");
    marks = toggleMark(marks, draft, "planar", 7, "S");
    const next = unmarkAll(marks, "light_cone");
    expect(next.light_cone).toEqual([]);
    expect(next.planar).toBe(marks.planar);
  });
});

describe("lugares que quedan", () => {
  it("son 30 menos lo cargado y lo marcado, entre las tres secciones", () => {
    expect(roomLeft(draft, emptyMarks())).toBe(MAX_BUILD_ITEMS - 2);
    const marks = toggleMark(toggleMark(emptyMarks(), draft, "planar", 5, "S"), draft, "relic_set", 6, "S");
    expect(roomLeft(draft, marks)).toBe(MAX_BUILD_ITEMS - 4);
  });

  it("al llegar al tope no deja marcar más, pero sí desmarcar", () => {
    const nearFull = draftOf({ light_cone: 10, relic_set: 10, planar: 8 });
    let marks = toggleMark(emptyMarks(), nearFull, "planar", 100, "S");
    marks = toggleMark(marks, nearFull, "planar", 101, "S");
    expect(roomLeft(nearFull, marks)).toBe(0);
    expect(toggleMark(marks, nearFull, "relic_set", 102, "S")).toBe(marks);
    expect(roomLeft(nearFull, toggleMark(marks, nearFull, "planar", 100, "S"))).toBe(1);
  });

  it("nunca es negativo", () => {
    const over = toggleMark(emptyMarks(), draft, "planar", 5, "S");
    expect(roomLeft(draftOf({ light_cone: 30 }), over)).toBe(0);
  });
});

describe("pruneMarks y marksToEntries", () => {
  it("descarta las marcas de ítems que ya están en la build", () => {
    const marks: Marks = { light_cone: [{ id: 1, priority: "S" }, { id: 10, priority: "A" }], relic_set: [], planar: [] };
    const pruned = pruneMarks(marks, draft);
    expect(pruned.light_cone).toEqual([{ id: 10, priority: "A" }]);
  });

  it("devuelve el mismo objeto si no hay nada que descartar", () => {
    const marks = toggleMark(emptyMarks(), draft, "light_cone", 10, "S");
    expect(pruneMarks(marks, draft)).toBe(marks);
  });

  it("arma el lote en el orden marcado y se salta lo que el catálogo no tiene", () => {
    const catalog: CatalogItem[] = [10, 11, 12].map((id) => ({ id, name: `Cono ${id}`, icon: `i/${id}`, path: null }));
    let marks = toggleMark(emptyMarks(), draft, "light_cone", 12, "B");
    marks = toggleMark(marks, draft, "light_cone", 99, "S");
    marks = toggleMark(marks, draft, "light_cone", 10, "S");
    expect(marksToEntries(marks, "light_cone", catalog)).toEqual([
      { item: catalog[2], priority: "B" },
      { item: catalog[0], priority: "S" },
    ]);
  });
});
