import { describe, expect, it } from "vitest";
import { parseLevelText, stepLevel } from "./level-field";

describe("campo de nivel (L12)", () => {
  it("un número escrito se ajusta al rango", () => {
    expect(parseLevelText("70", 1, 80)).toBe(70);
    expect(parseLevelText("95", 1, 80)).toBe(80);
    expect(parseLevelText("0", 1, 80)).toBe(1);
    expect(parseLevelText("0", 0, 15)).toBe(0);
    expect(parseLevelText(" 7a0 ", 1, 80)).toBe(70);
  });

  it("vacío o sin dígitos: no hay número, vuelve al anterior", () => {
    expect(parseLevelText("", 1, 80)).toBeNull();
    expect(parseLevelText("  ", 1, 80)).toBeNull();
    expect(parseLevelText("abc", 1, 80)).toBeNull();
  });

  it("+ y − parten de lo escrito sin aplicar, no del valor viejo", () => {
    expect(stepLevel("70", 80, 1, 1, 80)).toBe(71);
    expect(stepLevel("70", 80, -1, 1, 80)).toBe(69);
    expect(stepLevel("", 42, 1, 1, 80)).toBe(43);
    expect(stepLevel("80", 80, 1, 1, 80)).toBe(80);
    expect(stepLevel("1", 1, -1, 1, 80)).toBe(1);
  });
});
