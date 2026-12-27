import { describe, expect, it } from "vitest";
import { MODE_FROM_API, MODE_META, MODE_ORDER } from "./tier-modes";

describe("modos de la tier list", () => {
  it("usa los nombres oficiales del juego, en el orden de las pestañas", () => {
    expect(MODE_ORDER.map((id) => [id, MODE_META[id].label, MODE_META[id].api])).toEqual([
      ["moc", "Recuerdo turbulento", "MOC"],
      ["pure-fiction", "Pura ficción", "PURE_FICTION"],
      ["apocalyptic-shadow", "Espejismo apocalíptico", "APOCALYPTIC_SHADOW"],
    ]);
  });

  it("traduce el valor de la API al id de la pantalla", () => {
    expect(MODE_FROM_API).toEqual({
      MOC: "moc",
      PURE_FICTION: "pure-fiction",
      APOCALYPTIC_SHADOW: "apocalyptic-shadow",
    });
  });
});
