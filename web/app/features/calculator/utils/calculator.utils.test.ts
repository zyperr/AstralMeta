import { describe, expect, it } from "vitest";
import type {
  CharacterMaterialCosts,
  ExpTable,
  MaterialPlan,
} from "../../../core/utils/character-materials";
import type {
  CalculatorCharacter,
  ItemDomainSource,
  TeamMember,
} from "../interfaces/calculator.interface";
import { toItemDomainMap } from "./calculator.adapter";
import {
  combineTeamMaterials,
  formatTeamExportText,
  groupMaterialsByDomain,
  MAX_TEAM_SIZE,
  parseStoredTeam,
  serializeTeam,
  TEAM_STORAGE_VERSION,
} from "./calculator.utils";

const char = (id: number, name: string): CalculatorCharacter => ({
  id,
  name,
  rarity: 5,
  element: "quantum",
  path: "hunt",
  icon: `https://x/${id}.png`,
});

const costsOf = (itemIds: { ascItem: number; dropItem: number }): CharacterMaterialCosts => ({
  ascensions: [
    [
      { itemId: 2, quantity: 4000 },
      { itemId: itemIds.dropItem, quantity: 5 },
    ],
    [
      { itemId: 2, quantity: 8000 },
      { itemId: itemIds.ascItem, quantity: 3 },
    ],
    [],
    [],
    [],
    [],
  ],
  skills: [
    {
      anchor: "Point01",
      kind: "basic",
      label: "ATQ básico",
      maxLevel: 6,
      steps: [
        { level: 1, requiredAscension: 0, requiredLevel: 1, materials: [] },
        {
          level: 2,
          requiredAscension: 2,
          requiredLevel: 20,
          materials: [
            { itemId: 2, quantity: 5000 },
            { itemId: 110111, quantity: 3 },
          ],
        },
      ],
    },
  ],
  traces: [],
  items: {
    2: { id: 2, name: "Crédito", rarity: 3, icon: null },
    [itemIds.ascItem]: { id: itemIds.ascItem, name: "Hierro del Vacío", rarity: 4, icon: null },
    [itemIds.dropItem]: { id: itemIds.dropItem, name: "Núcleo apagado", rarity: 2, icon: null },
    110111: { id: 110111, name: "Flecha del cazador", rarity: 2, icon: null },
  },
});

const EXP_TABLE: ExpTable = {
  levelExp: Object.fromEntries(
    Array.from({ length: 29 }, (_, i) => [i + 1, 1000]),
  ),
  books: [{ itemId: 211, exp: 1000 }],
  items: { 211: { id: 211, name: "Noticias del viaje", rarity: 2, icon: null } },
};

describe("combineTeamMaterials", () => {
  it("suma los materiales de múltiples personajes sin duplicar ítems", () => {
    const seele: TeamMember = {
      character: char(1102, "Seele"),
      costs: costsOf({ ascItem: 110406, dropItem: 111011 }),
      plan: {
        current: { level: 1, ascension: 0, skills: { Point01: 1 } },
        target: { level: 30, ascension: 2, skills: { Point01: 2 } },
        includeTraces: false,
      },
    };
    const silverWolf: TeamMember = {
      character: char(1006, "Silver Wolf"),
      costs: costsOf({ ascItem: 110406, dropItem: 111011 }),
      plan: {
        current: { level: 20, ascension: 0, skills: { Point01: 1 } },
        target: { level: 30, ascension: 2, skills: { Point01: 1 } },
        includeTraces: false,
      },
    };

    const summary = combineTeamMaterials([seele, silverWolf], EXP_TABLE);

    // Seele: A0->A2 (12000) + skill (5000) + EXP 1->30 (29000/10 = 2900) = 19900
    // Silver Wolf: A0->A2 (12000) + EXP 20->30 (10000/10 = 1000) = 13000
    expect(summary.creditsTotal).toBe(32900);
    expect(summary.total.find((s) => s.itemId === 110406)?.quantity).toBe(6);
    expect(summary.total.find((s) => s.itemId === 111011)?.quantity).toBe(10);
    expect(summary.total.find((s) => s.itemId === 110111)?.quantity).toBe(3);
    expect(summary.total.find((s) => s.itemId === 211)?.quantity).toBe(39);
    expect(new Set(summary.total.map((s) => s.itemId)).size).toBe(summary.total.length);
  });
});

describe("groupMaterialsByDomain y formatTeamExportText", () => {
  it("agrupa por dominio fusionando regiones y deja los de Universo Simulado/sin dominio en Otros", () => {
    const itemMap = toItemDomainMap({
      items: {
        "2": [{ id: 1002, name: "Cáliz (oro): Flor de la riqueza", type: "CALYX_GOLDEN" }],
        "211": [
          {
            id: 1001,
            name: "Cáliz (oro): Flor de los recuerdos",
            type: "CALYX_GOLDEN",
            locations: [{ world: "Jarilo-VI", area: "Afueras" }],
          },
          {
            id: 1011,
            name: "Cáliz (oro): Flor de los recuerdos",
            type: "CALYX_GOLDEN",
            locations: [{ world: "Luofu", area: "Comisión" }],
          },
        ],
        "110406": [{ id: 1101, name: "Sombra estancada: Forma del cuanto", type: "STAGNANT_SHADOW" }],
        "111011": [{ id: 130, name: "Universo Simulado: Mundo 3", type: "SIMULATED_UNIVERSE" }],
      },
    });

    const items: Record<number, { id: number; name: string; rarity: number; icon: null }> = {
      2: { id: 2, name: "Crédito", rarity: 3, icon: null },
      211: { id: 211, name: "Noticias del viaje", rarity: 2, icon: null },
      110406: { id: 110406, name: "Hierro del Vacío", rarity: 4, icon: null },
      111011: { id: 111011, name: "Núcleo apagado", rarity: 2, icon: null },
    };
    const total = [
      { itemId: 2, quantity: 10000 },
      { itemId: 110406, quantity: 6 },
      { itemId: 211, quantity: 4 },
      { itemId: 111011, quantity: 10 },
    ];

    const groups = groupMaterialsByDomain(total, items, itemMap as Record<number, ItemDomainSource[]>);

    expect(groups.map((g) => [g.type, g.name])).toEqual([
      ["CALYX_GOLDEN", "Flor de los recuerdos"],
      ["STAGNANT_SHADOW", "Forma del cuanto"],
      ["OTHER", "Otros orígenes"],
    ]);
    expect(groups[0].locations).toHaveLength(2);
    expect(groups[2].items[0]).toMatchObject({ itemId: 111011, quantity: 10 });

    const text = formatTeamExportText(
      [
        {
          character: char(1102, "Seele"),
          costs: costsOf({ ascItem: 110406, dropItem: 111011 }),
          plan: {
            current: { level: 1, ascension: 0, skills: { Point01: 1 } },
            target: { level: 80, ascension: 6, skills: { Point01: 6 } },
            includeTraces: true,
          },
        },
      ],
      total,
      items,
      groups,
    );

    expect(text).toContain("Seele");
    expect(text).toContain("[Sombra estancada: Forma del cuanto]");
    expect(text).toContain("Hierro del Vacío x6");
    expect(text).toContain("Total general:");
  });
});

describe("serializeTeam y parseStoredTeam", () => {
  const planA: MaterialPlan = {
    current: { level: 1, ascension: 0, skills: { Point01: 1, Point02: 1 } },
    target: { level: 80, ascension: 6, skills: { Point01: 6, Point02: 10 } },
    includeTraces: true,
  };
  const planB: MaterialPlan = {
    current: { level: 20, ascension: 1, skills: {} },
    target: { level: 40, ascension: 3, skills: {} },
    includeTraces: false,
  };
  const memberOf = (id: number, plan = planA): TeamMember => ({
    character: char(id, `Personaje ${id}`),
    costs: costsOf({ ascItem: 110406, dropItem: 111011 }),
    plan,
  });
  const raw = (members: unknown, version: unknown = TEAM_STORAGE_VERSION) =>
    JSON.stringify({ version, members });

  it("conserva id y plan en la ida y vuelta", () => {
    const stored = parseStoredTeam(serializeTeam([memberOf(1102, planA), memberOf(1006, planB)]));
    expect(stored).toEqual([
      { characterId: 1102, plan: planA },
      { characterId: 1006, plan: planB },
    ]);
  });

  it("no guarda los costos ni el personaje completo", () => {
    const text = serializeTeam([memberOf(1102)]);
    expect(text).not.toContain("costs");
    expect(text).not.toContain("icon");
  });

  it("devuelve [] sin datos, con JSON corrupto o con otra versión", () => {
    expect(parseStoredTeam(null)).toEqual([]);
    expect(parseStoredTeam("{no es json")).toEqual([]);
    expect(parseStoredTeam("null")).toEqual([]);
    expect(parseStoredTeam(raw([{ characterId: 1, plan: planA }], 99))).toEqual([]);
    expect(parseStoredTeam(JSON.stringify({ version: 1, members: "x" }))).toEqual([]);
  });

  it("descarta las entradas inválidas y conserva las válidas", () => {
    const stored = parseStoredTeam(
      raw([
        { characterId: "1102", plan: planA },
        { characterId: 0, plan: planA },
        { characterId: -3, plan: planA },
        { characterId: 1.5, plan: planA },
        { characterId: 2, plan: { ...planA, includeTraces: "si" } },
        { characterId: 3, plan: { ...planA, target: undefined } },
        { characterId: 4, plan: { ...planA, current: { level: "1", ascension: 0, skills: {} } } },
        { characterId: 5, plan: { ...planA, current: { level: 1, ascension: 0, skills: { a: "1" } } } },
        { characterId: 6, plan: { ...planA, current: { level: 1, ascension: 0, skills: [1] } } },
        null,
        "texto",
        { characterId: 1006, plan: planB },
      ]),
    );
    expect(stored).toEqual([{ characterId: 1006, plan: planB }]);
  });

  it("deduplica por personaje conservando el primero", () => {
    const stored = parseStoredTeam(
      raw([
        { characterId: 1102, plan: planA },
        { characterId: 1102, plan: planB },
      ]),
    );
    expect(stored).toEqual([{ characterId: 1102, plan: planA }]);
  });

  it("recorta el equipo al máximo permitido", () => {
    const members = [1, 2, 3, 4, 5, 6].map((characterId) => ({ characterId, plan: planA }));
    const stored = parseStoredTeam(raw(members));
    expect(stored).toHaveLength(MAX_TEAM_SIZE);
    expect(stored.map((e) => e.characterId)).toEqual([1, 2, 3, 4]);
  });
});
