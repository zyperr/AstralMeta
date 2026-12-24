import { describe, expect, it, vi } from "vitest";
import type { CharacterDetailApi, ProgressionExpApi } from "../interfaces/character.interface";
import { toExpTable, toMaterialCosts } from "./character.materials.adapter";
import { toCharacterDetail } from "./character.adapter";
import acheron from "./__fixtures__/character-1308.json";
import aglaea from "./__fixtures__/character-1402.json";
import kafka from "./__fixtures__/character-1005.json";
import sparxie from "./__fixtures__/character-1501.json";
import expFixture from "./__fixtures__/progression-exp-1.json";

/** Completa los campos que el fixture no trae (solo se usan los de materiales). */
function apiFrom(
  fixture: { id: number; name: string; rarity: number; path: string; element: string },
  parts: unknown,
  extra: Partial<CharacterDetailApi> = {},
): CharacterDetailApi {
  return {
    ...fixture,
    max_sp: 120,
    icon: "icon.png",
    preview: "preview.png",
    portrait: "portrait.png",
    alt_icon: null,
    alt_preview: null,
    alt_portrait: null,
    skills: [],
    ...(parts as Partial<CharacterDetailApi>),
    ...extra,
  } as CharacterDetailApi;
}

const acheronApi = apiFrom(acheron, acheron);
const aglaeaApi = apiFrom(aglaea, aglaea);
const expApi = expFixture as unknown as ProgressionExpApi;

describe("toMaterialCosts: Acheron (1308)", () => {
  const costs = toMaterialCosts(acheronApi);

  it("trae 6 costos de ascensión; A0→A1 tiene créditos y materiales", () => {
    expect(costs.ascensions).toHaveLength(6);
    expect(costs.ascensions[0]).toEqual([
      { itemId: 2, quantity: 4000 },
      { itemId: 114001, quantity: 5 },
    ]);
  });

  it("trae 4 habilidades con su nivel máximo y el nivel 1 gratis", () => {
    expect(costs.skills.map((s) => [s.anchor, s.kind, s.maxLevel])).toEqual([
      ["Point01", "basic", 6],
      ["Point02", "skill", 10],
      ["Point03", "ultimate", 10],
      ["Point04", "talent", 10],
    ]);
    expect(costs.skills[0].label).toBe("ATQ básico");
    expect(costs.skills[0].steps[0]).toMatchObject({ level: 1, materials: [] });
    expect(costs.skills[2].steps).toHaveLength(10);
    expect(costs.skills[2].steps[9].level).toBe(10);
    expect(costs.skills[2].steps[9].requiredAscension).toBe(6);
  });

  it("ignora la técnica (Point05)", () => {
    expect(costs.skills.some((s) => s.anchor === "Point05")).toBe(false);
    expect(costs.traces.some((t) => t.anchor === "Point05")).toBe(false);
  });

  it("trae 3 rastros mayores y 10 menores, con el nivel requerido", () => {
    expect(costs.traces.filter((t) => t.major)).toHaveLength(3);
    expect(costs.traces.filter((t) => !t.major)).toHaveLength(10);
    const point17 = costs.traces.find((t) => t.anchor === "Point17");
    expect(point17).toMatchObject({ major: false, requiredLevel: 75, requiredAscension: 0 });
    expect(costs.traces.find((t) => t.anchor === "Point08")?.requiredAscension).toBe(6);
  });

  it("incluye los ítems con su nombre (Crédito)", () => {
    expect(costs.items[2]).toMatchObject({ id: 2, name: "Crédito" });
  });
});

describe("toMaterialCosts: casos límite", () => {
  it("sin materials_info deja items vacío y no rompe", () => {
    const api = apiFrom(acheron, acheron, { materials_info: undefined });
    expect(toMaterialCosts(api).items).toEqual({});
  });

  it("ignora anchors desconocidos", () => {
    const base = acheronApi.skill_trees[0];
    const api = apiFrom(acheron, acheron, {
      skill_trees: [...acheronApi.skill_trees, { ...base, anchor: "Raro01" }, { ...base, anchor: "Point99" }],
    });
    expect(toMaterialCosts(api).skills).toHaveLength(4);
    expect(toMaterialCosts(api).traces).toHaveLength(13);
  });

  it("omite con un solo aviso el costo de un nodo de prefijo desconocido", () => {
    const skill = acheronApi.skill_trees.find((t) => t.anchor === "Point02")!;
    const api = apiFrom(acheron, acheron, {
      skill_trees: [...acheronApi.skill_trees, { ...skill, id: 9999001 }],
    });
    const expected = toMaterialCosts(acheronApi);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(toMaterialCosts(api)).toEqual(expected);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        "Costo de materiales omitido (9999001): prefijo desconocido para el personaje 1308",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("descarta cantidades no positivas y agrupa ítems repetidos en un paso", () => {
    const api = apiFrom(acheron, acheron, {
      skill_trees: [
        {
          id: 1308002,
          anchor: "Point02",
          max_level: 2,
          pre_points: [],
          icon: null,
          levels: [
            { level: 0, promotion: 0, materials: [] },
            {
              level: 0,
              promotion: 1,
              materials: [
                { item_id: 2, quantity: 100 },
                { item_id: 2, quantity: 50 },
                { item_id: 5, quantity: 0 },
                { item_id: 6, quantity: -3 },
                { item_id: 7, quantity: Number.NaN },
              ],
            },
          ],
        },
      ],
    });
    expect(toMaterialCosts(api).skills[0].steps[1].materials).toEqual([{ itemId: 2, quantity: 150 }]);
  });

  it("ordena los nodos por anchor aunque lleguen desordenados", () => {
    const api = apiFrom(acheron, acheron, {
      skill_trees: [...acheronApi.skill_trees].reverse(),
    });
    expect(toMaterialCosts(api).skills.map((s) => s.anchor)).toEqual([
      "Point01",
      "Point02",
      "Point03",
      "Point04",
    ]);
  });

  it("sin skill_trees ni promociones devuelve costos vacíos", () => {
    const api = apiFrom(acheron, { promotions: [], skill_trees: [] });
    const costs = toMaterialCosts(api);
    expect(costs.ascensions).toEqual([[], [], [], [], [], []]);
    expect(costs.skills).toEqual([]);
    expect(costs.traces).toEqual([]);
  });
});

describe("toMaterialCosts: Aglaea (1402, vía Recuerdo)", () => {
  it("trae 6 habilidades con las del mnemoduende (máximo 6)", () => {
    const costs = toMaterialCosts(aglaeaApi);
    expect(costs.skills).toHaveLength(6);
    const memoSkill = costs.skills.find((s) => s.kind === "memoSkill");
    const memoTalent = costs.skills.find((s) => s.kind === "memoTalent");
    expect(memoSkill).toMatchObject({ anchor: "Point19", maxLevel: 6, label: "Habilidad de mnemoduende" });
    expect(memoTalent).toMatchObject({ anchor: "Point20", maxLevel: 6, label: "Talento de mnemoduende" });
  });
});

describe("toMaterialCosts: Chispa (1501, Habilidad de Exultación)", () => {
  const sparxieApi = apiFrom(sparxie, sparxie);
  const costs = toMaterialCosts(sparxieApi);

  it("trae 5 habilidades; Point22 es la de Exultación, con 10 niveles", () => {
    expect(costs.skills.map((s) => s.anchor)).toEqual([
      "Point01",
      "Point02",
      "Point03",
      "Point04",
      "Point22",
    ]);
    const elation = costs.skills[4];
    expect(elation).toMatchObject({
      kind: "elation",
      label: "Habilidad de Exultación",
      maxLevel: 10,
    });
    expect(elation.steps.map((s) => s.requiredAscension)).toEqual([0, 1, 2, 3, 4, 4, 5, 5, 6, 6]);
    const credits = elation.steps
      .flatMap((s) => s.materials)
      .filter((m) => m.itemId === 2)
      .reduce((total, m) => total + m.quantity, 0);
    expect(credits).toBe(520_000);
  });

  it.each([
    ["Acheron", acheronApi],
    ["Kafka", apiFrom(kafka, kafka)],
  ])("%s no tiene Habilidad de Exultación", (_, api) => {
    expect(toMaterialCosts(api).skills.some((s) => s.kind === "elation")).toBe(false);
  });

  it("Point21 y Point23 no agregan habilidades ni rastros", () => {
    const free = { max_level: 1, pre_points: [], icon: null, levels: [{ level: 0, promotion: 0, materials: [] }] };
    const api = apiFrom(sparxie, sparxie, {
      skill_trees: [
        ...sparxieApi.skill_trees,
        { ...free, id: 1501421, anchor: "Point21" },
        { ...free, id: 1501423, anchor: "Point23" },
      ],
    });
    expect(toMaterialCosts(api)).toEqual(costs);
  });
});

describe("toMaterialCosts: versión mejorada", () => {
  const enhancedTrees = acheronApi.skill_trees.map((t) => ({ ...t, id: Number(`1${t.id}`) }));

  it.each([
    ["después", [...acheronApi.skill_trees, ...enhancedTrees]],
    ["antes", [...enhancedTrees, ...acheronApi.skill_trees]],
  ])("no suma la copia mejorada si llega %s de los nodos normales", (_, skill_trees) => {
    const api = apiFrom(acheron, acheron, { skill_trees });
    expect(toMaterialCosts(api)).toEqual(toMaterialCosts(acheronApi));
  });

  it("Kafka (1005): 4 habilidades, 13 rastros y 802.500 créditos en rastros", () => {
    const costs = toMaterialCosts(apiFrom(kafka, kafka));
    const traceCredits = costs.traces
      .flatMap((t) => t.materials)
      .filter((m) => m.itemId === 2)
      .reduce((total, m) => total + m.quantity, 0);
    expect(costs.skills).toHaveLength(4);
    expect(costs.traces).toHaveLength(13);
    expect(traceCredits).toBe(802_500);
  });
});

describe("toCharacterDetail: materialCosts", () => {
  it("llena materialCosts desde la respuesta", () => {
    const detail = toCharacterDetail(acheronApi);
    expect(detail?.materialCosts.skills).toHaveLength(4);
    expect(detail?.materialCosts.ascensions).toHaveLength(6);
  });
});

describe("toExpTable", () => {
  it("arma la tabla de EXP y los libros ordenados", () => {
    const table = toExpTable(expApi);
    expect(table?.levelExp[1]).toBe(200);
    expect(table?.levelExp[100]).toBeUndefined();
    expect(table?.books).toEqual([
      { itemId: 211, exp: 1000 },
      { itemId: 212, exp: 5000 },
      { itemId: 213, exp: 20000 },
    ]);
    expect(table?.items[213].name).toBe("Guía del espíritu viajero");
  });

  it("es null sin niveles válidos o sin libros", () => {
    expect(toExpTable({ levels: [], materials: expApi.materials })).toBeNull();
    expect(toExpTable({ levels: expApi.levels, materials: [] })).toBeNull();
    expect(toExpTable({ levels: [], materials: [] })).toBeNull();
  });
});
