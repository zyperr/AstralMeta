import { describe, expect, it } from "vitest";
import type { SkillCombat } from "../interfaces/character.interface";
import { skillChips, usesEnergy } from "./character.skill-chips";

const NONE: SkillCombat = {
  energyGain: null,
  breakMain: 0,
  breakAll: 0,
  breakAdjacent: 0,
  spCost: null,
  spGain: null,
};
const texts = (combat: SkillCombat | null, cost: Parameters<typeof skillChips>[1] = null) =>
  skillChips(combat, cost).map(({ label, value }) => `${label} ${value}`);

describe("skillChips", () => {
  it("básico de Seele", () => {
    expect(texts({ ...NONE, energyGain: 20, breakMain: 10, spGain: 1 })).toEqual([
      "Energía +20",
      "Ruptura 10",
      "Pts. de habilidad +1",
    ]);
  });

  it("definitiva de Seele: el coste va primero", () => {
    expect(texts({ ...NONE, energyGain: 5, breakMain: 30 }, { amount: 120, isEnergy: true })).toEqual([
      "Coste de energía 120",
      "Energía +5",
      "Ruptura 30",
    ]);
  });

  it("definitiva de Acheron: el coste no es energía", () => {
    expect(texts({ ...NONE, breakMain: 15, breakAll: 20 }, { amount: 9, isEnergy: false })).toEqual([
      "Coste 9",
      "Ruptura 15 · a todos 20",
    ]);
  });

  it("ruptura con adyacentes, solo a todos y solo a adyacentes", () => {
    expect(texts({ ...NONE, breakMain: 20, breakAdjacent: 10 })).toEqual(["Ruptura 20 · adyacentes 10"]);
    expect(texts({ ...NONE, breakMain: 20, breakAll: 10, breakAdjacent: 10 })).toEqual([
      "Ruptura 20 · a todos 10 · adyacentes 10",
    ]);
    expect(texts({ ...NONE, breakAll: 10 })).toEqual(["Ruptura a todos 10"]);
    expect(texts({ ...NONE, breakAdjacent: 5 })).toEqual(["Ruptura adyacentes 5"]);
  });

  it("el punto gastado se lee como menos", () => {
    const [chip] = skillChips({ ...NONE, spCost: 1 }, null);
    expect(chip).toMatchObject({ label: "Pts. de habilidad", value: "\u22121", spoken: "menos 1" });
  });

  it("no muestra ceros ni nulos, ni nada sin datos", () => {
    expect(texts(NONE)).toEqual([]);
    expect(texts({ ...NONE, energyGain: 0, spCost: 0, spGain: 0 })).toEqual([]);
    expect(texts(null)).toEqual([]);
    expect(texts(null, { amount: 0, isEnergy: true })).toEqual([]);
    expect(texts(null, { amount: null, isEnergy: true })).toEqual([]);
  });
});

describe("usesEnergy", () => {
  it("es falso si ninguna habilidad da energía", () => {
    expect(usesEnergy([{ combat: NONE }, { combat: { ...NONE, energyGain: 0 } }])).toBe(false);
    expect(usesEnergy([{ combat: NONE }, { combat: { ...NONE, energyGain: 5 } }])).toBe(true);
  });

  it("sin datos de combate supone energía, como antes", () => {
    expect(usesEnergy([{ combat: null }])).toBe(true);
  });
});
