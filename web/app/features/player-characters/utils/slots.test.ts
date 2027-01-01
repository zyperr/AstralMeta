import { describe, expect, it } from "vitest";
import { EDITOR_SLOT_ORDER, EDITOR_SLOT_TITLE, neighborEditorSlot, neighborSlot, SLOT_ORDER, slotSummary, SLOT_TITLE } from "./slots";
import { toPlayerCharacters } from "./player-character.adapter";
import { characterApi, relicApi } from "./__fixtures__/player-characters";

const make = (over = {}) => (toPlayerCharacters({ personajes: [characterApi(over)] }) ?? [])[0];

describe("ranuras del escenario", () => {
  it("son nueve: seis piezas, el cono, las trazas y los Eidolones", () => {
    expect(SLOT_ORDER).toEqual(["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT", "cone", "traces", "eidolons"]);
  });

  it("cada una tiene su título", () => {
    expect(SLOT_TITLE).toMatchObject({ BODY: "Torso", NECK: "Esfera planar", OBJECT: "Cuerda de enlace", cone: "Cono de luz", traces: "Trazas", eidolons: "Eidolones" });
  });

  it("las flechas recorren todas sin cerrar la hoja y dan la vuelta", () => {
    expect(neighborSlot("HEAD", 1)).toBe("HAND");
    expect(neighborSlot("HEAD", -1)).toBe("eidolons");
    expect(neighborSlot("eidolons", 1)).toBe("HEAD");
    expect(neighborSlot("OBJECT", 1)).toBe("cone");
  });
});

describe("slotSummary (nombre accesible de la ranura)", () => {
  it("pieza con su set y nivel", () => {
    expect(slotSummary(make(), "BODY")).toBe("Camisa de cazador, +15");
  });
  it("ranura vacía", () => {
    expect(slotSummary(make(), "HEAD")).toBe("vacía");
  });
  it("pieza sin datos del catálogo", () => {
    const pc = make({ reliquias: [relicApi({ id: 70001, sinDatos: true, nombre: null, set: null, rareza: null, icono: null })] });
    expect(slotSummary(pc, "BODY")).toBe("sin datos todavía (pieza 70001), +15");
  });
  it("cono con nivel y superposición, o sin cono", () => {
    expect(slotSummary(make(), "cone")).toBe("En la noche, nivel 80, S1");
    expect(slotSummary(make({ conoDeLuz: null }), "cone")).toBe("sin cono");
  });
  it("trazas y Eidolones", () => {
    expect(slotSummary(make(), "traces")).toBe("2 trazas guardadas");
    expect(slotSummary(make({ trazas: [] }), "traces")).toBe("sin trazas guardadas");
    expect(slotSummary(make({ eidolon: 1 }), "eidolons")).toBe("Eidolón 1 de 6");
    expect(slotSummary(make({ eidolon: 0 }), "eidolons")).toBe("sin Eidolones");
  });
});

describe("ranuras del editor (T10a)", () => {
  it("el nivel es una ranura más, antes del cono, y las flechas dan la vuelta", () => {
    expect(EDITOR_SLOT_ORDER).toEqual(["level", "cone", "HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT", "traces", "eidolons"]);
    expect(neighborEditorSlot("level", -1)).toBe("eidolons");
    expect(neighborEditorSlot("eidolons", 1)).toBe("level");
    expect(neighborEditorSlot("cone", 1)).toBe("HEAD");
    expect(EDITOR_SLOT_TITLE.level).toBe("Nivel");
    expect(EDITOR_SLOT_TITLE.cone).toBe("Cono de luz");
  });

  it("la vista de solo lectura sigue con sus nueve ranuras", () => {
    expect(SLOT_ORDER).toHaveLength(9);
    expect(neighborSlot("cone", -1)).toBe("OBJECT");
  });
});
