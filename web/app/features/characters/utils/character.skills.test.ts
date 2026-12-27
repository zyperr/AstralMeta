import { describe, expect, it } from "vitest";
import type { CharacterSkillApi } from "../interfaces/character.interface";
import {
  defaultSkillLevel,
  skillKind,
  skillTabLabel,
  splitSkillSets,
  toCharacterSkill,
} from "./character.skills";

function api(id: number, type: string, maxLevel = 10): CharacterSkillApi {
  return {
    id,
    name: `Habilidad ${id}`,
    max_level: maxLevel,
    element: "",
    type_text: type,
    effect_text: "",
    desc: "",
    params: [],
    icon: null,
  };
}

const ids = (list: { id: number }[] | null) => list?.map((s) => s.id);

describe("skillKind / skillTabLabel", () => {
  it("clasifica los tipos principales", () => {
    expect(skillKind("ATQ básico")).toBe("basic");
    expect(skillKind("Habilidad básica")).toBe("skill");
    expect(skillKind("Habilidad definitiva")).toBe("ultimate");
    expect(skillKind("Talento")).toBe("talent");
    expect(skillKind("Técnica")).toBe("technique");
    expect(skillKind("Rastro inherente")).toBe("other");
  });

  it("etiquetas cortas", () => {
    expect(skillTabLabel("Habilidad básica")).toBe("Habilidad");
    expect(skillTabLabel("Habilidad definitiva")).toBe("Definitiva");
    expect(skillTabLabel("ATQ básico")).toBe("ATQ básico");
    expect(skillTabLabel("Habilidad de apoyo")).toBe("Habilidad de apoyo");
  });
});

describe("defaultSkillLevel", () => {
  it("usa el máximo base del juego", () => {
    expect(defaultSkillLevel("basic", 10)).toBe(6);
    expect(defaultSkillLevel("basic", 4)).toBe(4);
    expect(defaultSkillLevel("skill", 15)).toBe(10);
    expect(defaultSkillLevel("ultimate", 15)).toBe(10);
    expect(defaultSkillLevel("talent", 15)).toBe(10);
    expect(defaultSkillLevel("technique", 1)).toBe(1);
    expect(defaultSkillLevel("other", 10)).toBe(6);
    expect(defaultSkillLevel("other", 15)).toBe(10);
    expect(defaultSkillLevel("other", 2)).toBe(2);
  });

  it("nunca baja de 1", () => {
    expect(defaultSkillLevel("basic", 0)).toBe(1);
  });
});

describe("splitSkillSets", () => {
  it("tipo Seele: normal + mejorado, descarta type vacío", () => {
    const skills = [
      api(110201, "ATQ básico"),
      api(110202, "Habilidad básica", 15),
      api(110206, ""),
      api(110207, "Técnica", 1),
      api(1110201, "ATQ básico"),
      api(1110202, "Habilidad básica", 15),
    ];
    const { normal, enhanced } = splitSkillSets(1102, skills);
    expect(ids(normal)).toEqual([110201, 110202, 110207]);
    expect(ids(enhanced)).toEqual([1110201, 1110202]);
    expect(normal[1].defaultLevel).toBe(10);
  });

  it("tipo Aglaea: el set 1+id de mnemoduende se suma al normal", () => {
    const skills = [
      api(140201, "ATQ básico"),
      api(140202, "Habilidad básica"),
      api(1140201, "Habilidad de mnemoduende"),
      api(1140202, "Talento de mnemoduende"),
    ];
    const { normal, enhanced } = splitSkillSets(1402, skills);
    expect(ids(normal)).toEqual([140201, 140202, 1140201, 1140202]);
    expect(enhanced).toBeNull();
  });

  it("personaje sin set extra", () => {
    const { normal, enhanced } = splitSkillSets(1001, [api(100101, "ATQ básico")]);
    expect(ids(normal)).toEqual([100101]);
    expect(enhanced).toBeNull();
  });

  it("ordena: básico, habilidad, definitiva, talento, otros y técnica al final", () => {
    const skills = [
      api(100107, "Técnica", 1),
      api(100106, "Habilidad de apoyo"),
      api(100104, "Talento"),
      api(100103, "Habilidad definitiva"),
      api(100105, "Rastro inherente"),
      api(100102, "Habilidad básica"),
      api(100101, "ATQ básico"),
    ];
    const { normal } = splitSkillSets(1001, skills);
    // Los "otros" conservan el orden de la API (100106 antes que 100105).
    expect(ids(normal)).toEqual([100101, 100102, 100103, 100104, 100106, 100105, 100107]);
  });

  it("ignora prefijos desconocidos", () => {
    const { normal } = splitSkillSets(1001, [api(100101, "ATQ básico"), api(999901, "Talento")]);
    expect(ids(normal)).toEqual([100101]);
  });

  it("convierte al modelo de pantalla", () => {
    const [skill] = splitSkillSets(1001, [
      { ...api(100101, "ATQ básico"), icon: "https://x/i.png", params: [[0.5]] },
    ]).normal;
    expect(skill).toMatchObject({
      type: "ATQ básico",
      kind: "basic",
      effect: "",
      maxLevel: 10,
      defaultLevel: 6,
      icon: "https://x/i.png",
      params: [[0.5]],
    });
  });
});

describe("datos de combate", () => {
  const fields = {
    energy_gain: 20,
    break_main: 10,
    break_all: 0,
    break_adjacent: 0,
    sp_cost: null,
    sp_gain: 1,
  };

  it("lee los campos de la API", () => {
    expect(toCharacterSkill({ ...api(110201, "ATQ básico"), ...fields }).combat).toEqual({
      energyGain: 20,
      breakMain: 10,
      breakAll: 0,
      breakAdjacent: 0,
      spCost: null,
      spGain: 1,
    });
  });

  it("es null si faltan o si el sync no los pudo cargar", () => {
    expect(toCharacterSkill(api(110201, "ATQ básico")).combat).toBeNull();
    const failed = Object.fromEntries(Object.keys(fields).map((name) => [name, null]));
    expect(toCharacterSkill({ ...api(110201, "ATQ básico"), ...failed }).combat).toBeNull();
  });

  it("limpia cada versión por separado y no compara entre ellas", () => {
    const main = { desc: "Inflige #1[i]%.", params: [[1]] };
    const { normal, enhanced } = splitSkillSets(1102, [
      { ...api(110203, "Habilidad definitiva"), ...main },
      api(110214, "Habilidad definitiva"),
      { ...api(1110203, "Habilidad definitiva"), ...main },
      api(1110214, "Habilidad definitiva"),
      api(1110207, "Técnica"),
    ]);
    expect(ids(normal)).toEqual([110203]);
    expect(ids(enhanced)).toEqual([1110203, 1110207]);
  });
});
