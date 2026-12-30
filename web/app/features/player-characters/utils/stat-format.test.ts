import { describe, expect, it } from "vitest";
import { formatStatValue, statLabel, truncateTo } from "./stat-format";

const NBSP = "\u00a0";

describe("truncateTo: se trunca como el juego, nunca se redondea hacia arriba", () => {
  it.each([
    [6.156, 1, 6.1],
    [6.19, 1, 6.1],
    [5.83, 1, 5.8],
    [28.999999999999996, 1, 29],
    [1234.9, 0, 1234],
    [0, 1, 0],
  ])("%s con %s decimales → %s", (value, decimals, expected) => {
    expect(truncateTo(value, decimals)).toBe(expected);
  });
});

describe("formatStatValue", () => {
  const stat = (over: Record<string, unknown>) => ({ property: "X", value: 1, isPercent: false, ...over });

  it("porcentaje: 0.06156 es 6,1 %, con un decimal y espacio duro", () => {
    expect(formatStatValue(stat({ property: "CriticalChanceBase", value: 0.06156, isPercent: true }))).toBe(`6,1${NBSP}%`);
  });

  it("porcentaje sin decimales útiles conserva el decimal", () => {
    expect(formatStatValue(stat({ property: "AttackAddedRatio", value: 0.05, isPercent: true }))).toBe(`5,0${NBSP}%`);
  });

  it("VEL lleva un decimal y se trunca", () => {
    expect(formatStatValue(stat({ property: "SpeedDelta", value: 4.69 }))).toBe("4,6");
    expect(formatStatValue(stat({ property: "SpeedDelta", value: 25 }))).toBe("25,0");
  });

  it.each(["HPDelta", "AttackDelta", "DefenceDelta"])("%s es entero y trunca", (property) => {
    expect(formatStatValue(stat({ property, value: 705.59 }))).toBe("705");
  });

  it("sin valor devuelve null: nunca se inventa", () => {
    expect(formatStatValue(stat({ value: null, isPercent: null }))).toBeNull();
  });

  it("un valor que no es finito devuelve null", () => {
    expect(formatStatValue(stat({ value: Number.NaN }))).toBeNull();
  });
});

describe("statLabel", () => {
  it("usa la abreviatura conocida de la propiedad", () => {
    expect(statLabel({ property: "CriticalChanceBase", name: "Probabilidad de golpe crítico" })).toBe("Prob. CRIT");
    expect(statLabel({ property: "SpeedDelta", name: "Velocidad" })).toBe("VEL");
  });
  it("sin propiedad conocida usa el nombre del catálogo", () => {
    expect(statLabel({ property: "Rara", name: "Algo nuevo" })).toBe("Algo nuevo");
  });
  it("sin propiedad ni nombre devuelve null", () => {
    expect(statLabel({ property: null, name: null })).toBeNull();
  });
});
