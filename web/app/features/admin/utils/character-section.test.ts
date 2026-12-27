import { describe, expect, it } from "vitest";
import { nextPending, parseCharacterId, parseSection } from "./character-section";

describe("parseCharacterId", () => {
  it.each([
    ["1", 1],
    ["1001", 1001],
    ["2147483647", 2147483647],
  ])("acepta %s", (id, expected) => {
    expect(parseCharacterId(id)).toBe(expected);
  });

  it.each(["", "0", "01", "-1", "1.5", "1e3", " 1", "1 ", "abc", "1001a", "2147483648"])(
    "rechaza %j",
    (id) => {
      expect(parseCharacterId(id)).toBeNull();
    },
  );
});

describe("parseSection", () => {
  it.each([
    [{}, "build"],
    [{ seccion: "build" }, "build"],
    [{ seccion: "resumen" }, "resumen"],
    [{ seccion: "Resumen" }, "build"],
    [{ seccion: "otra" }, "build"],
    [{ seccion: ["resumen", "build"] }, "resumen"],
  ])("%j es %s", (params, expected) => {
    expect(parseSection(params)).toBe(expected);
  });
});

describe("nextPending", () => {
  const character = (id: number, hasBuild: boolean, hasSummary: boolean) => ({
    id,
    hasBuild,
    hasSummary,
  });
  const list = [
    character(10, false, true),
    character(20, false, false),
    character(30, true, false),
    character(40, false, true),
  ];

  it("toma el siguiente sin ese contenido en el orden de la lista", () => {
    expect(nextPending(list, 10, "build")?.id).toBe(20);
    expect(nextPending(list, 20, "build")?.id).toBe(40);
    expect(nextPending(list, 10, "resumen")?.id).toBe(20);
    expect(nextPending(list, 20, "resumen")?.id).toBe(30);
  });

  it("da la vuelta al llegar al final", () => {
    expect(nextPending(list, 40, "build")?.id).toBe(10);
    expect(nextPending(list, 30, "resumen")?.id).toBe(20);
  });

  it("nunca devuelve el actual", () => {
    const one = [character(1, false, false), character(2, true, true)];
    expect(nextPending(one, 1, "build")).toBeNull();
  });

  it("devuelve null si no queda ninguno", () => {
    expect(nextPending([character(1, true, true), character(2, true, true)], 1, "resumen")).toBeNull();
    expect(nextPending([], 1, "build")).toBeNull();
  });
});
