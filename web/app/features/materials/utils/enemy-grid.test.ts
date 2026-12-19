import { describe, expect, it } from "vitest";
import { COLLAPSED_COUNT, visibleEnemyKeys } from "./enemy-grid";

const make = (n: number, simulated: (i: number) => boolean = () => false) =>
  Array.from({ length: n }, (_, i) => ({ key: i + 1, simulated: simulated(i) }));

describe("visibleEnemyKeys", () => {
  it("con todos y pocos enemigos muestra todo y no se pliega", () => {
    const result = visibleEnemyKeys(make(5), "all", false);
    expect([...result.visible]).toEqual([1, 2, 3, 4, 5]);
    expect(result.matching).toBe(5);
    expect(result.collapsible).toBe(false);
  });

  it("con todos y más del límite muestra los primeros 12 hasta expandir", () => {
    const items = make(20);
    const folded = visibleEnemyKeys(items, "all", false);
    expect(folded.visible.size).toBe(COLLAPSED_COUNT);
    expect(folded.visible.has(12)).toBe(true);
    expect(folded.visible.has(13)).toBe(false);
    expect(folded.matching).toBe(20);
    expect(folded.collapsible).toBe(true);

    const expanded = visibleEnemyKeys(items, "all", true);
    expect(expanded.visible.size).toBe(20);
    expect(expanded.collapsible).toBe(true);
  });

  it("el filtro simulated deja solo los del Universo Simulado", () => {
    const items = make(10, (i) => i % 2 === 0);
    const result = visibleEnemyKeys(items, "simulated", false);
    expect([...result.visible]).toEqual([1, 3, 5, 7, 9]);
    expect(result.matching).toBe(5);
    expect(result.collapsible).toBe(false);
  });

  it("el plegado se aplica sobre los filtrados cuando hay más de 12 coincidencias", () => {
    const items = make(30, (i) => i % 3 !== 0); // 20 simulados
    const folded = visibleEnemyKeys(items, "simulated", false);
    expect(folded.matching).toBe(20);
    expect(folded.collapsible).toBe(true);
    expect(folded.visible.size).toBe(COLLAPSED_COUNT);
    expect([...folded.visible].every((key) => items[key - 1].simulated)).toBe(true);
    expect(visibleEnemyKeys(items, "simulated", true).visible.size).toBe(20);
  });

  it("con exactamente 12 coincidencias no se pliega", () => {
    const items = make(15, (i) => i < 12);
    const result = visibleEnemyKeys(items, "simulated", false);
    expect(result.matching).toBe(12);
    expect(result.collapsible).toBe(false);
    expect(result.visible.size).toBe(12);
  });

  it("respeta un límite personalizado", () => {
    expect(visibleEnemyKeys(make(6), "all", false, 4).visible.size).toBe(4);
  });
});
