import { describe, expect, it } from "vitest";
import { slotOfField, toIssues, withSlotIssues } from "./editor-issues";

describe("a qué ranura lleva cada campo de un build_invalida (L18)", () => {
  it.each([
    ["nivel", "level"],
    ["ascension", "level"],
    ["varianteId", "level"],
    ["eidolon", "eidolons"],
    ["mejoradoId", "traces"],
    ["trazas.1102202", "traces"],
    ["conoDeLuz.id", "cone"],
    ["conoDeLuz.ascension", "cone"],
    ["conoDeLuz.superposicion", "cone"],
    ["reliquias.BODY.principal", "BODY"],
    ["reliquias.HEAD.substats.8", "HEAD"],
    ["reliquias.HEAD.substats", "HEAD"],
    ["reliquias.OBJECT", "OBJECT"],
  ])("%s → %s", (campo, slot) => {
    expect(slotOfField(campo)).toBe(slot);
  });

  it("un campo desconocido no se pierde: cae en el nivel, que está siempre a mano", () => {
    expect(slotOfField("algo.nuevo")).toBe("level");
    expect(slotOfField("reliquias.HAT.id")).toBe("level");
  });

  it("cada problema lleva su ranura y su texto, sin repetidos", () => {
    const issues = toIssues([
      { campo: "nivel", mensaje: "Uno" },
      { campo: "nivel", mensaje: "Uno" },
      { campo: "reliquias.HEAD.id", mensaje: "Dos" },
    ]);
    expect(issues).toEqual([
      { campo: "nivel", mensaje: "Uno", slot: "level" },
      { campo: "reliquias.HEAD.id", mensaje: "Dos", slot: "HEAD" },
    ]);
  });

  it("los problemas de una ranura", () => {
    const issues = toIssues([{ campo: "eidolon", mensaje: "a" }, { campo: "nivel", mensaje: "b" }]);
    expect(withSlotIssues(issues, "eidolons").map((i) => i.mensaje)).toEqual(["a"]);
    expect(withSlotIssues(issues, "cone")).toEqual([]);
  });
});
