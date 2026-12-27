import { describe, expect, it } from "vitest";
import type { CharacterSkill, SkillCombat } from "../interfaces/character.interface";
import { mergeRepeatedSkills } from "./character.skill-merge";

const combat = (breakMain = 0, breakAll = 0, breakAdjacent = 0): SkillCombat => ({
  energyGain: null,
  breakMain,
  breakAll,
  breakAdjacent,
  spCost: null,
  spGain: null,
});

const skill = (id: number, over: Partial<CharacterSkill> = {}): CharacterSkill => ({
  id,
  name: `Habilidad ${id}`,
  type: "Habilidad definitiva",
  kind: "ultimate",
  effect: "ATQ AdE",
  maxLevel: 10,
  defaultLevel: 10,
  params: [],
  desc: "Texto propio.",
  icon: "",
  combat: combat(),
  ...over,
});

const ids = (skills: CharacterSkill[]) => skills.map(({ id }) => id);

describe("mergeRepeatedSkills", () => {
  it("Acheron: deja una definitiva con la ruptura de sus golpes (R9, R10)", () => {
    const hit = { params: [[0.144, 0.09, 0.72]], desc: "Inflige una pequeña cantidad de Daño." };
    const merged = mergeRepeatedSkills([
      skill(130803, { params: [[0.144, 0.09, 0.72, 9, 0.36, 2.232, 1.8]], desc: "Inflige #1[i]%." }),
      skill(130814, { ...hit, combat: combat(5, 5) }),
      skill(130815, { ...hit, combat: combat(5, 5) }),
      skill(130816, { ...hit, combat: combat(5, 5) }),
      skill(130817, { params: [[0.72]], desc: "Inflige Daño de Rayo.", combat: combat(0, 5) }),
    ]);
    expect(ids(merged)).toEqual([130803]);
    expect(merged[0].combat).toEqual(combat(15, 20));
  });

  it("Rappa, definitiva: quita las que no tienen descripción y suma su ruptura", () => {
    const merged = mergeRepeatedSkills([
      skill(131703, { desc: "Obtiene #1[i]." }),
      skill(131714, { desc: "", combat: combat(10, 0, 5) }),
      skill(131715, { desc: " ", combat: combat(10, 0, 5) }),
      skill(131716, { desc: "", combat: combat(0, 10) }),
      skill(131717, { desc: "" }),
    ]);
    expect(ids(merged)).toEqual([131703]);
    expect(merged[0].combat).toEqual(combat(20, 10, 10));
  });

  it("Rappa, básico: la principal ya trae el total y no se duplica (R10)", () => {
    const merged = mergeRepeatedSkills([
      skill(131708, { desc: "Golpe.", params: [[0.3, 0.5, 0.6]], combat: combat(10, 0, 5) }),
      skill(131712, { desc: "Golpe.", params: [[0.6]], combat: combat(0, 5) }),
      skill(131718, { desc: "Inflige #1[i]%.", params: [[0.3, 0.5, 0.6, 1]], combat: combat(25, 0, 15) }),
    ]);
    expect(ids(merged)).toEqual([131718]);
    expect(merged[0].combat).toEqual(combat(25, 0, 15));
  });

  it("Dan Heng IL: quita Cancelar y conserva las que tienen marcadores", () => {
    const merged = mergeRepeatedSkills([
      skill(121302, { desc: "Acumula #1[i]." }),
      skill(121309, { effect: "Cancelar", desc: "Cancela la potenciación." }),
      skill(121310, { desc: "Inflige #1[i]%.", params: [[1.9]], combat: combat(30, 0, 10) }),
    ]);
    expect(ids(merged)).toEqual([121302, 121310]);
  });

  it("Aglaea: una habilidad sin ruptura y con texto propio se queda (R11)", () => {
    const skills = [
      skill(140202, { desc: "Regenera #1[i]%.", params: [[0.25, 1]] }),
      skill(140209, { desc: "Regenera los PV del Sastre.", params: [[0.25]] }),
    ];
    expect(mergeRepeatedSkills(skills)).toEqual(skills);
  });

  it("un golpe con texto y sin valores propios que comparar se queda (Silver Wolf 150610)", () => {
    const skills = [
      skill(1, { desc: "Inflige #1[i]%.", params: [[1]] }),
      skill(2, { desc: "Inflige una gran cantidad de Daño.", combat: combat(0, 10) }),
    ];
    expect(mergeRepeatedSkills(skills)).toEqual(skills);
  });

  it("sin una principal del mismo tipo no oculta nada", () => {
    const skills = [
      skill(1, { desc: "Inflige #1[i]%." }),
      skill(2, { type: "Técnica", kind: "technique", desc: "" }),
    ];
    expect(mergeRepeatedSkills(skills)).toEqual(skills);
  });

  it("sin datos de combate igual quita las vacías", () => {
    const merged = mergeRepeatedSkills([
      skill(1, { desc: "Inflige #1[i]%.", combat: null }),
      skill(2, { desc: "", combat: null }),
    ]);
    expect(ids(merged)).toEqual([1]);
    expect(merged[0].combat).toBeNull();
  });
});
