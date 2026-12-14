import { describe, expect, it } from "vitest";
import type { PromotionStats } from "../interfaces/character.interface";
import {
  calcBaseStats,
  formatStat,
  getAscension,
  getLevelCap,
  isAscensionBoundary,
} from "./character.stats";

// Datos reales de Siete de Marzo (id 1001).
const HP = [144, 201.6, 259.2, 316.8, 374.4, 432, 489.6];
const ATK = [69.6, 97.44, 125.28, 153.12, 180.96, 208.8, 236.64];
const DEF = [78, 109.2, 140.4, 171.6, 202.8, 234, 265.2];

const promotions: PromotionStats[] = HP.map((hp, i) => ({
  ascension: i,
  hp: { base: hp, step: 7.2 },
  atk: { base: ATK[i], step: 3.48 },
  def: { base: DEF[i], step: 3.9 },
  spd: { base: 101, step: 0 },
}));

describe("calcBaseStats", () => {
  it("nivel 1", () => {
    const s = calcBaseStats(promotions, 1, false)!;
    expect(s.hp).toBeCloseTo(144);
    expect(s.atk).toBeCloseTo(69.6);
    expect(s.def).toBeCloseTo(78);
    expect(s.spd).toBeCloseTo(101);
  });

  it("nivel 80 coincide con el juego", () => {
    const s = calcBaseStats(promotions, 80, false)!;
    expect(s.hp).toBeCloseTo(1058.4);
    expect(s.atk).toBeCloseTo(511.56);
    expect(s.def).toBeCloseTo(573.3);
    expect(s.spd).toBeCloseTo(101);
    expect(formatStat(s.hp)).toBe("1058");
    expect(formatStat(s.atk)).toBe("511");
    expect(formatStat(s.def)).toBe("573");
  });

  it("nivel 20 sin ascender y ascendido", () => {
    expect(calcBaseStats(promotions, 20, false)!.hp).toBeCloseTo(280.8);
    expect(calcBaseStats(promotions, 20, true)!.hp).toBeCloseTo(338.4);
  });

  it("sin promociones devuelve null", () => {
    expect(calcBaseStats([], 10, false)).toBeNull();
  });

  it("busca por ascensión y no por índice", () => {
    const shuffled = [...promotions].reverse();
    expect(calcBaseStats(shuffled, 80, false)).toEqual(calcBaseStats(promotions, 80, false));
    expect(calcBaseStats(shuffled, 20, true)).toEqual(calcBaseStats(promotions, 20, true));
  });

  it("devuelve null si falta la ascensión necesaria", () => {
    expect(calcBaseStats(promotions.slice(0, 2), 80, false)).toBeNull();
  });

  it("limita el nivel a 1..80", () => {
    expect(calcBaseStats(promotions, 0, false)).toEqual(calcBaseStats(promotions, 1, false));
    expect(calcBaseStats(promotions, 81, false)).toEqual(calcBaseStats(promotions, 80, false));
  });
});

describe("getAscension", () => {
  it.each([
    [1, 0, 0],
    [20, 0, 1],
    [21, 1, 1],
    [30, 1, 2],
    [31, 2, 2],
    [70, 5, 6],
    [71, 6, 6],
    [80, 6, 6],
  ])("nivel %i: sin ascender %i, ascendido %i", (level, plain, ascended) => {
    expect(getAscension(level, false)).toBe(plain);
    expect(getAscension(level, true)).toBe(ascended);
  });

  it("limita el nivel fuera de rango", () => {
    expect(getAscension(0, false)).toBe(0);
    expect(getAscension(81, false)).toBe(6);
  });
});

describe("isAscensionBoundary", () => {
  it("detecta niveles límite", () => {
    expect(isAscensionBoundary(20)).toBe(true);
    expect(isAscensionBoundary(70)).toBe(true);
    expect(isAscensionBoundary(80)).toBe(false);
    expect(isAscensionBoundary(25)).toBe(false);
  });
});

describe("getLevelCap", () => {
  it("nivel máximo por ascensión", () => {
    expect(getLevelCap(0)).toBe(20);
    expect(getLevelCap(6)).toBe(80);
  });
});
