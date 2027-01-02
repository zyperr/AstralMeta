import { describe, expect, it, vi } from "vitest";
import { createHoldRepeat } from "./hold-repeat";
import { parseLevelText, stepLevel, stepLevelTo } from "./level-field";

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

describe("nivel: mantener apretado repite y frena en el mínimo y el máximo (L53)", () => {
  it("stepLevelTo dice el valor nuevo, o null si no cambia (extremo)", () => {
    expect(stepLevelTo("70", 60, 1, 1, 80)).toBe(71);
    expect(stepLevelTo("60", 60, 1, 1, 80)).toBe(61);
    expect(stepLevelTo("80", 80, 1, 1, 80)).toBeNull();
    expect(stepLevelTo("1", 1, -1, 1, 80)).toBeNull();
    expect(stepLevelTo("99", 80, 1, 1, 80)).toBeNull();
    // Lo escrito manda: 95 se ajusta a 80 y ese ya es un cambio si el valor de afuera era otro.
    expect(stepLevelTo("95", 60, 1, 1, 80)).toBe(80);
  });

  it("con el paso del campo, apretado sube de 78 a 80 y se queda ahí", () => {
    vi.useFakeTimers();
    let value = 78;
    const calls: number[] = [];
    const hold = createHoldRepeat({
      step: () => {
        const next = stepLevelTo(String(value), value, 1, 1, 80);
        if (next === null) return false;
        value = next;
        calls.push(next);
        return true;
      },
    });
    hold.press();
    vi.advanceTimersByTime(10_000);
    hold.release();
    vi.useRealTimers();
    expect(calls).toEqual([79, 80]);
    expect(value).toBe(80);
  });
});
