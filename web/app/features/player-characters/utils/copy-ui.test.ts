import { describe, expect, it } from "vitest";
import type { CharacterDraft, DraftRelic } from "../interfaces/character-editor.interface";
import { copyFocusTarget, keepCopyNoteAfterSave, pieceNoteVisible } from "./copy-ui";

const relic = (over: Partial<DraftRelic> = {}): DraftRelic => ({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [], ...over });
const draft = (over: Partial<CharacterDraft> = {}): CharacterDraft => ({
  characterId: 1101,
  variantId: 1101,
  level: 80,
  promotion: 6,
  eidolon: 0,
  enhancedId: null,
  traces: [],
  lightCone: null,
  relics: [],
  ...over,
});

describe("foco al copiar el set (T14, JD-A3-003)", () => {
  it("al aparecer la confirmación el foco va a su encabezado", () => {
    expect(copyFocusTarget({ confirming: true, chosenId: 1102 })).toEqual({ kind: "heading" });
  });
  it("al volver a la lista, a la fila del personaje elegido", () => {
    expect(copyFocusTarget({ confirming: false, chosenId: 1102 })).toEqual({ kind: "row", characterId: 1102 });
  });
  it("al abrir la lista, sin elegir nada, no se mueve el foco", () => {
    expect(copyFocusTarget({ confirming: false, chosenId: null })).toBeNull();
  });
});

describe("aviso de la copia del set al guardar (T14, JD-A3-004)", () => {
  it("se quita si el borrador no cambió desde que se mandó", () => {
    expect(keepCopyNoteAfterSave(draft({ level: 70 }), draft({ level: 70 }))).toBe(false);
  });
  it("se conserva si el borrador cambió mientras se guardaba (una copia hecha en el medio)", () => {
    const sent = draft();
    const now = draft({ relics: [relic()] });
    expect(keepCopyNoteAfterSave(sent, now)).toBe(true);
  });
});

describe("nota de la pieza copiada (T14, JD-A3-006)", () => {
  const note = { text: "Copiaste la pieza de A.", copiedId: 61083, epoch: 2 };
  it("se muestra mientras la ranura tenga esa pieza, aunque se le cambie el nivel", () => {
    expect(pieceNoteVisible(note, relic(), 2)).toBe(true);
    expect(pieceNoteVisible(note, relic({ level: 3 }), 2)).toBe(true);
  });
  it("no se muestra si la ranura quedó vacía o con otra pieza", () => {
    expect(pieceNoteVisible(note, undefined, 2)).toBe(false);
    expect(pieceNoteVisible(note, relic({ id: 61084 }), 2)).toBe(false);
  });
  it("no se muestra si después hubo otra copia o un deshacer del set, aunque la pieza tenga el mismo id", () => {
    expect(pieceNoteVisible(note, relic(), 3)).toBe(false);
  });
  it("sin nota, nada", () => {
    expect(pieceNoteVisible(null, relic(), 0)).toBe(false);
  });
});
