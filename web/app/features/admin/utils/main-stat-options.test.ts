import { describe, expect, it } from "vitest";
import { parseMainStatOptions } from "./main-stat-options";

const option = { property: "HPAddedRatio", name: "PV", is_percent: true };

describe("parseMainStatOptions", () => {
  it("devuelve las ranuras con sus opciones", () => {
    const api = [
      { slot: "BODY", options: [{ ...option, base: 1 }] },
      { slot: "OBJECT", options: [] },
    ];
    expect(parseMainStatOptions(api)).toEqual([
      { slot: "BODY", options: [option] },
      { slot: "OBJECT", options: [] },
    ]);
  });

  it.each([
    ["sin cuerpo", undefined],
    ["un objeto", { slot: "BODY", options: [] }],
    ["una ranura desconocida", [{ slot: "WINGS", options: [] }]],
    ["sin opciones", [{ slot: "BODY" }]],
    ["una opción sin property", [{ slot: "BODY", options: [{ name: "PV", is_percent: true }] }]],
    ["una opción sin nombre", [{ slot: "BODY", options: [{ property: "x", is_percent: true }] }]],
    ["is_percent de texto", [{ slot: "BODY", options: [{ ...option, is_percent: "true" }] }]],
  ])("es null con %s", (_, value) => {
    expect(parseMainStatOptions(value)).toBeNull();
  });
});
