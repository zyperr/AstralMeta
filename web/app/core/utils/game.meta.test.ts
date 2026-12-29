import { describe, expect, it } from "vitest";
import { RELIC_SLOT_LABEL } from "./game.meta";

describe("RELIC_SLOT_LABEL", () => {
  it("etiqueta las seis ranuras en español", () => {
    expect(Object.values(RELIC_SLOT_LABEL)).toEqual([
      "Cabeza",
      "Manos",
      "Torso",
      "Pies",
      "Esfera",
      "Cuerda",
    ]);
  });
});
