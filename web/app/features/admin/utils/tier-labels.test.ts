import { describe, expect, it } from "vitest";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import { addLabel, placedLabel, placeDetail } from "./tier-labels";

const march: PanelCharacter = {
  id: 1001,
  name: "Siete de Marzo",
  icon: "",
  element: "ice",
  elementLabel: "Hielo",
  path: "preservation",
  pathLabel: "Preservación",
  hasBuild: false,
  hasSummary: false,
};

describe("textos de los retratos", () => {
  it("nombra con elemento y vía al agregar", () => {
    expect(addLabel(march, "S")).toBe("Agregar Siete de Marzo (Hielo, Preservación) a S");
  });

  it("nombra con su puesto al que ya está ubicado", () => {
    const place = { tier: "A", index: 1, count: 4 } as const;
    expect(placedLabel(march, place)).toBe("Siete de Marzo, Hielo, Preservación, puesto 2 de A");
    expect(placeDetail(march, place)).toBe("Hielo, Preservación. Puesto 2 de 4 en A");
  });
});
