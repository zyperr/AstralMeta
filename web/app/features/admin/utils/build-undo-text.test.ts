import { describe, expect, it } from "vitest";
import type { BuildItem } from "../interfaces/build-draft.interface";
import type { UndoRecord, UndoResult } from "./build-draft";
import { undoOutcome, undoSummary } from "./build-undo-text";

const nouns = { plural: "conos de luz", singular: "cono de luz" };
const name = (id: number) => `Cono ${id}`;
const item = (id: number, priority: BuildItem["priority"], note = ""): BuildItem => ({
  id,
  name: `Cono ${id}`,
  icon: "",
  priority,
  note,
});
const draft = { priority: "S" as const, index: 0 };

describe("undoSummary", () => {
  it("cuenta el lote agregado por prioridad", () => {
    const record: UndoRecord = {
      type: "add",
      kind: "light_cone",
      added: [
        { id: 1, priority: "S" },
        { id: 2, priority: "B" },
        { id: 3, priority: "S" },
      ],
    };
    expect(undoSummary(record, nouns, name)).toBe("Agregaste 3 conos de luz: 2 en S, 1 en B.");
    expect(undoSummary({ ...record, added: [record.added[0]] }, nouns, name)).toBe("Agregaste 1 cono de luz: 1 en S.");
  });

  it("dice qué se quitó, con su prioridad y si tenía nota", () => {
    const one: UndoRecord = { type: "remove", kind: "light_cone", removed: [{ item: item(1, "A", "hola"), index: 0 }] };
    expect(undoSummary(one, nouns, name)).toBe("Quitaste Cono 1 (prioridad A, con nota).");
    const two: UndoRecord = {
      type: "remove",
      kind: "light_cone",
      removed: [
        { item: item(1, "A"), index: 0 },
        { item: item(2, "B"), index: 0 },
      ],
    };
    expect(undoSummary(two, nouns, name)).toBe("Quitaste 2 conos de luz: Cono 1, Cono 2.");
  });

  it("dice de qué prioridad a cuál se pasó", () => {
    const record: UndoRecord = { type: "move", kind: "light_cone", id: 4, from: { priority: "A", index: 1 }, to: draft };
    expect(undoSummary(record, nouns, name)).toBe("Pasaste Cono 4 de la prioridad A a la S.");
  });
});

describe("undoOutcome", () => {
  const ok = (applied: number, skipped = 0): UndoResult => ({ draft: {} as UndoResult["draft"], applied, skipped });
  const add: UndoRecord = { type: "add", kind: "light_cone", added: [{ id: 1, priority: "S" }] };
  const remove: UndoRecord = { type: "remove", kind: "light_cone", removed: [{ item: item(7, "S"), index: 0 }] };
  const move: UndoRecord = { type: "move", kind: "light_cone", id: 4, from: { priority: "A", index: 1 }, to: draft };

  it("confirma lo revertido", () => {
    expect(undoOutcome(add, ok(3), name)).toBe("Deshiciste el agregado: 3 ítems quitados.");
    expect(undoOutcome(add, ok(1), name)).toBe("Deshiciste el agregado: 1 ítem quitado.");
    expect(undoOutcome(remove, ok(1), name)).toBe("Restauraste Cono 7.");
    expect(undoOutcome(move, ok(1), name)).toBe("Cono 4 volvió a prioridad A.");
  });

  it("avisa lo que se dejó como estaba por haberlo cambiado después", () => {
    expect(undoOutcome(add, ok(1, 2), name)).toContain("2 quedaron como estaban porque los cambiaste después.");
    expect(undoOutcome(add, ok(2, 1), name)).toContain("1 quedó como estaba porque lo cambiaste después.");
  });

  it("explica por qué no se pudo", () => {
    expect(undoOutcome(remove, { ...ok(0, 1), reason: "full" }, name)).toMatch(/máximo de recomendaciones/);
    expect(undoOutcome(move, { ...ok(0, 1), reason: "changed" }, name)).toBe(
      "Ya no se puede deshacer: lo cambiaste después.",
    );
  });
});
