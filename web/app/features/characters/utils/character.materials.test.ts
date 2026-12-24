import { describe, expect, it } from "vitest";
import type {
  CharacterDetailApi,
  CharacterMaterialCosts,
  MaterialItem,
  MaterialStack,
  ProgressionExpApi,
} from "../interfaces/character.interface";
import {
  ascensionsForLevel,
  calculateMaterials,
  creditBreakdown,
  defaultPlan,
  expToBooks,
  isValidLevelAscension,
  levelCredits,
  mergeStacks,
  normalizePlan,
  sortMaterials,
  type MaterialPlan,
} from "./character.materials";
import { toExpTable, toMaterialCosts } from "./character.materials.adapter";
import acheron from "./__fixtures__/character-1308.json";
import aglaea from "./__fixtures__/character-1402.json";
import sparxie from "./__fixtures__/character-1501.json";
import expFixture from "./__fixtures__/progression-exp-1.json";

const acheronCosts: CharacterMaterialCosts = toMaterialCosts(acheron as unknown as CharacterDetailApi);
const aglaeaCosts: CharacterMaterialCosts = toMaterialCosts(aglaea as unknown as CharacterDetailApi);
const sparxieCosts: CharacterMaterialCosts = toMaterialCosts(sparxie as unknown as CharacterDetailApi);
const expTable = toExpTable(expFixture as unknown as ProgressionExpApi);

const qty = (stacks: MaterialStack[], itemId: number): number =>
  stacks.find((s) => s.itemId === itemId)?.quantity ?? 0;

function plan(
  current: { level?: number; ascension?: number; skills?: Record<string, number> },
  target: { level?: number; ascension?: number; skills?: Record<string, number> },
  includeTraces = false,
): MaterialPlan {
  return {
    current: { level: 1, ascension: 0, skills: {}, ...current },
    target: { level: 1, ascension: 0, skills: {}, ...target },
    includeTraces,
  };
}

describe("ascensionsForLevel / isValidLevelAscension", () => {
  it("en los niveles límite valen dos ascensiones", () => {
    expect(ascensionsForLevel(20)).toEqual([0, 1]);
    expect(ascensionsForLevel(30)).toEqual([1, 2]);
    expect(ascensionsForLevel(70)).toEqual([5, 6]);
  });

  it("fuera de un límite vale una sola", () => {
    expect(ascensionsForLevel(1)).toEqual([0]);
    expect(ascensionsForLevel(21)).toEqual([1]);
    expect(ascensionsForLevel(55)).toEqual([4]);
    expect(ascensionsForLevel(80)).toEqual([6]);
  });

  it("fuera de rango no vale ninguna", () => {
    expect(ascensionsForLevel(0)).toEqual([]);
    expect(ascensionsForLevel(81)).toEqual([]);
  });

  it("valida la combinación", () => {
    expect(isValidLevelAscension(20, 1)).toBe(true);
    expect(isValidLevelAscension(20, 3)).toBe(false);
    expect(isValidLevelAscension(50, 0)).toBe(false);
  });
});

describe("defaultPlan", () => {
  it("va de 1/A0 a 80/A6 con todo al máximo y rastros", () => {
    const p = defaultPlan(acheronCosts);
    expect(p.current).toEqual({
      level: 1,
      ascension: 0,
      skills: { Point01: 1, Point02: 1, Point03: 1, Point04: 1 },
    });
    expect(p.target).toEqual({
      level: 80,
      ascension: 6,
      skills: { Point01: 6, Point02: 10, Point03: 10, Point04: 10 },
    });
    expect(p.includeTraces).toBe(true);
  });
});

describe("normalizePlan", () => {
  it("corrige ascensión inválida para el nivel", () => {
    const n = normalizePlan(plan({ level: 20, ascension: 3 }, { level: 50, ascension: 0 }), acheronCosts);
    expect(n.current).toMatchObject({ level: 20, ascension: 1 });
    expect(n.target).toMatchObject({ level: 50, ascension: 3 });
  });

  it("acota el nivel a 1..80 y lo vuelve entero", () => {
    const n = normalizePlan(plan({ level: 0 }, { level: 95, ascension: 6 }), acheronCosts);
    expect(n.current.level).toBe(1);
    expect(n.target.level).toBe(80);
    expect(normalizePlan(plan({ level: 33.6, ascension: 2 }, { level: 40 }), acheronCosts).current.level).toBe(34);
    expect(normalizePlan(plan({ level: Number.NaN }, {}), acheronCosts).current.level).toBe(1);
  });

  it("el objetivo nunca es menor que el actual", () => {
    const n = normalizePlan(
      plan(
        { level: 50, ascension: 4, skills: { Point02: 8 } },
        { level: 30, ascension: 1, skills: { Point02: 3 } },
      ),
      acheronCosts,
    );
    expect(n.target.level).toBe(50);
    expect(n.target.ascension).toBe(4);
    expect(n.target.skills.Point02).toBe(8);
  });

  it("sube la ascensión objetivo a la actual en un nivel límite", () => {
    const n = normalizePlan(plan({ level: 20, ascension: 1 }, { level: 20, ascension: 0 }), acheronCosts);
    expect(n.target.ascension).toBe(1);
  });

  it("acota las habilidades y completa las que faltan", () => {
    const n = normalizePlan(
      plan({ skills: { Point01: 0, Point02: 99 } }, { skills: { Point03: 99 } }),
      acheronCosts,
    );
    expect(n.current.skills).toEqual({ Point01: 1, Point02: 10, Point03: 1, Point04: 1 });
    // Sin valor en el objetivo, queda igual al actual; los valores altos se acotan al máximo.
    expect(n.target.skills).toEqual({ Point01: 1, Point02: 10, Point03: 10, Point04: 1 });
  });

  it("descarta habilidades que el personaje no tiene", () => {
    const n = normalizePlan(plan({ skills: { Point19: 3 } }, {}), acheronCosts);
    expect(n.current.skills).not.toHaveProperty("Point19");
  });
});

describe("levelCredits", () => {
  it("1 crédito por cada 10 de EXP, redondeando hacia arriba", () => {
    expect(levelCredits(200)).toBe(20);
    expect(levelCredits(5)).toBe(1);
    expect(levelCredits(0)).toBe(0);
  });
});

describe("expToBooks", () => {
  const books = [
    { itemId: 211, exp: 1000 },
    { itemId: 212, exp: 5000 },
    { itemId: 213, exp: 20000 },
  ];

  it("usa el libro más grande mientras alcance", () => {
    expect(expToBooks(5_797_920, books)).toEqual([
      { itemId: 213, quantity: 289 },
      { itemId: 212, quantity: 3 },
      { itemId: 211, quantity: 3 },
    ]);
  });

  it("redondea hacia arriba con el libro más chico", () => {
    expect(expToBooks(1, books)).toEqual([{ itemId: 211, quantity: 1 }]);
    expect(expToBooks(20_001, books)).toEqual([
      { itemId: 213, quantity: 1 },
      { itemId: 211, quantity: 1 },
    ]);
  });

  it("omite cantidades en 0 y no depende del orden de entrada", () => {
    expect(expToBooks(20_000, [...books].reverse())).toEqual([{ itemId: 213, quantity: 1 }]);
  });

  it("con 0 EXP o sin libros devuelve []", () => {
    expect(expToBooks(0, books)).toEqual([]);
    expect(expToBooks(1000, [])).toEqual([]);
  });
});

describe("sortMaterials", () => {
  const item = (id: number, name: string, rarity: number): MaterialItem => ({
    id,
    name,
    rarity,
    icon: null,
  });
  const items: Record<number, MaterialItem> = {
    2: item(2, "Crédito", 3),
    10: item(10, "Zeta", 5),
    11: item(11, "Álef", 4),
    12: item(12, "Beta", 4),
    13: item(13, "Ñandú", 2),
  };
  const stack = (itemId: number): MaterialStack => ({ itemId, quantity: 1 });

  it("Crédito primero, luego rareza descendente y nombre ascendente", () => {
    const sorted = sortMaterials([13, 12, 10, 2, 11].map(stack), items);
    expect(sorted.map((s) => s.itemId)).toEqual([2, 10, 11, 12, 13]);
  });

  it("los ítems sin información van al final ordenados por id", () => {
    const sorted = sortMaterials([99, 12, 50, 2].map(stack), items);
    expect(sorted.map((s) => s.itemId)).toEqual([2, 12, 50, 99]);
  });

  it("no modifica la entrada", () => {
    const input = [12, 2].map(stack);
    sortMaterials(input, items);
    expect(input.map((s) => s.itemId)).toEqual([12, 2]);
  });
});

describe("calculateMaterials", () => {
  it("expTable de prueba existe", () => {
    expect(expTable).not.toBeNull();
  });

  it("sin rango, con rastros, solo suma los rastros", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 40, ascension: 2 }, { level: 40, ascension: 2 }, true));
    expect(r.groups.ascension).toEqual([]);
    expect(r.groups.level).toEqual([]);
    expect(r.groups.skills.length).toBeGreaterThan(0);
    expect(r.exp).toEqual({ total: 0, credits: 0, books: [] });
  });

  it("sin rango y sin rastros todo queda vacío", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 40, ascension: 2 }, { level: 40, ascension: 2 }));
    expect(r.total).toEqual([]);
    expect(r.exp?.total).toBe(0);
    expect(r.warnings).toEqual([]);
  });

  it("devuelve el plan normalizado", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 20, ascension: 3 }, { level: 50, ascension: 0 }));
    expect(r.plan.current.ascension).toBe(1);
    expect(r.plan.target.ascension).toBe(3);
  });

  it("rango completo de Acheron coincide con la suma directa del JSON", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));

    // Suma calculada desde el JSON crudo, sin pasar por el adaptador.
    const raw = new Map<number, number>();
    const add = (m: { item_id: number; quantity: number }) =>
      raw.set(m.item_id, (raw.get(m.item_id) ?? 0) + m.quantity);
    for (const p of acheron.promotions) p.materials.forEach(add);
    for (const t of acheron.skill_trees) for (const l of t.levels) l.materials.forEach(add);
    // Créditos de nivel: 1 por cada 10 de EXP.
    raw.set(2, (raw.get(2) ?? 0) + 579_792);
    for (const book of expToBooks(5_797_920, [
      { itemId: 211, exp: 1000 },
      { itemId: 212, exp: 5000 },
      { itemId: 213, exp: 20000 },
    ])) {
      raw.set(book.itemId, (raw.get(book.itemId) ?? 0) + book.quantity);
    }

    const total = new Map(r.total.map((s) => [s.itemId, s.quantity]));
    expect(total).toEqual(raw);

    expect(qty(r.total, 2)).toBe(3_308_000 + 579_792);
    expect(qty(r.total, 241)).toBe(8);
    expect(qty(r.total, 110223)).toBe(139);
    expect(r.exp?.total).toBe(5_797_920);
    expect(r.groups.level).toEqual([
      { itemId: 2, quantity: 579_792 },
      { itemId: 213, quantity: 289 },
      { itemId: 212, quantity: 3 },
      { itemId: 211, quantity: 3 },
    ]);
    expect(r.warnings).toEqual([]);
  });

  it("el total es la suma de los tres grupos", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    const sum = new Map<number, number>();
    for (const s of [...r.groups.ascension, ...r.groups.level, ...r.groups.skills]) {
      sum.set(s.itemId, (sum.get(s.itemId) ?? 0) + s.quantity);
    }
    expect(new Map(r.total.map((s) => [s.itemId, s.quantity]))).toEqual(sum);
    // Cada ítem aparece una sola vez por grupo.
    for (const group of [r.groups.ascension, r.groups.level, r.groups.skills]) {
      expect(new Set(group.map((s) => s.itemId)).size).toBe(group.length);
    }
  });

  it("A0→A2 suma las dos primeras promociones", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 1, ascension: 0 }, { level: 40, ascension: 2 }));
    const expected = new Map<number, number>();
    for (const p of acheron.promotions.slice(0, 2)) {
      for (const m of p.materials) expected.set(m.item_id, (expected.get(m.item_id) ?? 0) + m.quantity);
    }
    expect(new Map(r.groups.ascension.map((s) => [s.itemId, s.quantity]))).toEqual(expected);
    // A1→A2 aporta 8000 créditos y 10 de 114001; A0→A1 aporta 4000 créditos y 5.
    expect(qty(r.groups.ascension, 2)).toBe(4000 + 8000);
    expect(qty(r.groups.ascension, 114001)).toBe(5 + 10);
  });

  it("la EXP es la suma de los niveles intermedios", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 1, ascension: 0 }, { level: 3, ascension: 0 }));
    // 200 (1→2) + 300 (2→3)
    expect(r.exp?.total).toBe(500);
    expect(r.groups.level).toEqual([
      { itemId: 2, quantity: 50 },
      { itemId: 211, quantity: 1 },
    ]);
  });

  it("subir de 1 a 2 cuesta 200 EXP y 20 créditos", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 1, ascension: 0 }, { level: 2, ascension: 0 }));
    expect(r.exp?.total).toBe(200);
    expect(r.exp?.credits).toBe(20);
    expect(qty(r.groups.level, 2)).toBe(20);
  });

  it("de 1 a 80 los créditos de nivel son 579.792", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(r.exp?.credits).toBe(579_792);
    expect(qty(r.groups.level, 2)).toBe(579_792);
  });

  it("el total de créditos suma ascensión, nivel y habilidades", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(qty(r.groups.level, 2)).toBe(579_792);
    expect(qty(r.total, 2)).toBe(
      qty(r.groups.ascension, 2) + qty(r.groups.level, 2) + qty(r.groups.skills, 2),
    );
  });

  it("con el mismo nivel no hay créditos de nivel", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({ level: 40, ascension: 2 }, { level: 40, ascension: 2 }));
    expect(r.groups.level.some((s) => s.itemId === 2)).toBe(false);
  });

  it("sin tabla de EXP no calcula nivel", () => {
    const r = calculateMaterials(acheronCosts, null, defaultPlan(acheronCosts));
    expect(r.exp).toBeNull();
    expect(r.groups.level).toEqual([]);
    expect(qty(r.total, 2)).toBeGreaterThan(0);
  });

  it("solo suma los pasos de habilidad dentro del rango", () => {
    const r = calculateMaterials(
      acheronCosts,
      expTable,
      plan({ skills: { Point02: 2 } }, { level: 80, ascension: 6, skills: { Point02: 4 } }),
    );
    const steps = acheronCosts.skills[1].steps;
    const expected = new Map<number, number>();
    for (const s of [steps[2], steps[3]]) {
      for (const m of s.materials) expected.set(m.itemId, (expected.get(m.itemId) ?? 0) + m.quantity);
    }
    expect(new Map(r.groups.skills.map((s) => [s.itemId, s.quantity]))).toEqual(expected);
  });

  it("los rastros son todo o nada", () => {
    const base = plan({ level: 1 }, { level: 80, ascension: 6 });
    const without = calculateMaterials(acheronCosts, expTable, base);
    const withTraces = calculateMaterials(acheronCosts, expTable, { ...base, includeTraces: true });
    expect(without.groups.skills).toEqual([]);
    expect(qty(withTraces.groups.skills, 2)).toBe(
      acheronCosts.traces.reduce((acc, t) => acc + qty(t.materials, 2), 0),
    );
  });

  it("Aglaea incluye las habilidades del mnemoduende", () => {
    const r = calculateMaterials(aglaeaCosts, expTable, defaultPlan(aglaeaCosts));
    expect(r.plan.target.skills).toMatchObject({ Point19: 6, Point20: 6 });

    const only = calculateMaterials(
      aglaeaCosts,
      expTable,
      plan({ skills: { Point19: 1, Point20: 1 } }, { level: 80, ascension: 6, skills: { Point19: 6, Point20: 6 } }),
    );
    const memoSteps = aglaeaCosts.skills
      .filter((s) => s.kind === "memoSkill" || s.kind === "memoTalent")
      .flatMap((s) => s.steps.flatMap((st) => st.materials));
    const expectedCredits = memoSteps.filter((m) => m.itemId === 2).reduce((a, m) => a + m.quantity, 0);
    expect(expectedCredits).toBeGreaterThan(0);
    expect(qty(only.groups.skills, 2)).toBe(expectedCredits);
  });

  it("incluye nombres e íconos de los ítems de costos y libros", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(r.items[2].name).toBe("Crédito");
    expect(r.items[213].name).toBe("Guía del espíritu viajero");
  });
});

describe("calculateMaterials: ascensión y nivel juntos", () => {
  it("Acheron rango completo: el Crédito aparece una vez con la suma", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(qty(r.groups.ascensionAndLevel, 2)).toBe(887_792);
    expect(r.credits.ascension).toBe(308_000);
    expect(r.credits.level).toBe(579_792);
    expect(r.groups.ascensionAndLevel.filter((s) => s.itemId === 2)).toHaveLength(1);
  });

  it("contiene los libros y los materiales de ascensión", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(r.groups.ascensionAndLevel).toEqual(
      mergeStacks([...r.groups.ascension, ...r.groups.level]),
    );
    expect(qty(r.groups.ascensionAndLevel, 213)).toBe(289);
    expect(qty(r.groups.ascensionAndLevel, 114001)).toBe(qty(r.groups.ascension, 114001));
  });

  it("no cambia el total: no se suma dos veces", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(qty(r.total, 2)).toBe(3_308_000 + 579_792);
  });

  it("Acheron rango completo: ascensión + nivel + habilidades + rastros es la cantidad de Crédito del total", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(r.credits.ascension + r.credits.level + r.credits.skills + r.credits.traces).toBe(
      qty(r.total, 2),
    );
    expect(qty(r.total, 2)).toBe(3_308_000 + 579_792);
  });

  it("sin cambio de nivel ni ascensión queda vacío y con 0 créditos", () => {
    const r = calculateMaterials(
      acheronCosts,
      expTable,
      plan({ level: 40, ascension: 2 }, { level: 40, ascension: 2 }),
    );
    expect(r.groups.ascensionAndLevel).toEqual([]);
    expect(r.credits).toEqual({ ascension: 0, level: 0, skills: 0, traces: 0 });
  });

  it("sin tabla de EXP muestra solo la ascensión", () => {
    const r = calculateMaterials(acheronCosts, null, defaultPlan(acheronCosts));
    expect(r.groups.ascensionAndLevel).toEqual(r.groups.ascension);
    expect(r.credits.level).toBe(0);
    expect(r.credits.ascension).toBe(308_000);
  });
});

describe("calculateMaterials: créditos de habilidades y rastros", () => {
  const base = defaultPlan(acheronCosts);

  it("sin rastros: todo el crédito es de habilidades", () => {
    const r = calculateMaterials(acheronCosts, expTable, { ...base, includeTraces: false });
    expect(r.credits.skills).toBe(2_197_500);
    expect(r.credits.traces).toBe(0);
  });

  it("con rastros: se separan de las habilidades y suman el total", () => {
    const r = calculateMaterials(acheronCosts, expTable, { ...base, includeTraces: true });
    expect(r.credits.skills).toBe(2_197_500);
    expect(r.credits.traces).toBe(802_500);
    expect(qty(r.groups.skills, 2)).toBe(3_000_000);
    expect(r.credits.ascension + r.credits.level + r.credits.skills + r.credits.traces).toBe(
      qty(r.total, 2),
    );
  });
});

describe("calculateMaterials: avisos", () => {
  it("avisa cuando una habilidad exige más ascensión que el objetivo", () => {
    const r = calculateMaterials(
      acheronCosts,
      expTable,
      plan({ skills: { Point03: 1 } }, { level: 40, ascension: 2, skills: { Point03: 10 } }),
    );
    const warning = r.warnings.find((w) => w.source === "Definitiva");
    expect(warning).toMatchObject({ requiredAscension: 6, level: 9 });
    expect(warning?.message).toBe("Definitiva nivel 9: requiere ascensión 6");
    // No bloquea: igual se suman los materiales.
    expect(qty(r.groups.skills, 2)).toBeGreaterThan(0);
  });

  it("no avisa si el objetivo alcanza la ascensión requerida", () => {
    const r = calculateMaterials(
      acheronCosts,
      expTable,
      plan({}, { level: 40, ascension: 2, skills: { Point03: 3 } }),
    );
    expect(r.warnings).toEqual([]);
  });

  it("avisa por los rastros: ascensión y nivel", () => {
    const r = calculateMaterials(
      acheronCosts,
      expTable,
      plan({}, { level: 70, ascension: 5 }, true),
    );
    const messages = r.warnings.map((w) => w.message);
    expect(messages).toContain("Rastros mayores: requiere ascensión 6");
    expect(messages).toContain("Rastros menores: requiere ascensión 6");
    expect(messages).toContain("Rastros menores: requiere nivel 80");
    expect(r.warnings.find((w) => w.requiredLevel === 80)?.source).toBe("Rastro menor");
  });

  it("nivel 70 con A6 avisa solo por el nivel de los rastros menores", () => {
    const r = calculateMaterials(acheronCosts, expTable, plan({}, { level: 70, ascension: 6 }, true));
    expect(r.warnings.map((w) => w.message)).toEqual(["Rastros menores: requiere nivel 80"]);
  });

  it("nivel 80 / A6 con todo no avisa", () => {
    const r = calculateMaterials(acheronCosts, expTable, defaultPlan(acheronCosts));
    expect(r.warnings).toEqual([]);
  });
});

describe("calculateMaterials: Habilidad de Exultación (Chispa)", () => {
  it("el plan por defecto lleva Point22 de 1 a 10 y suma sus 520.000 créditos", () => {
    const full = defaultPlan(sparxieCosts);
    expect(full.current.skills.Point22).toBe(1);
    expect(full.target.skills.Point22).toBe(10);

    const withElation = calculateMaterials(sparxieCosts, expTable, full);
    const withoutElation = calculateMaterials(sparxieCosts, expTable, {
      ...full,
      target: { ...full.target, skills: { ...full.target.skills, Point22: 1 } },
    });
    expect(withElation.credits.skills - withoutElation.credits.skills).toBe(520_000);
  });

  it("un plan guardado sin Point22 se normaliza a 1 → 1", () => {
    const stored = plan(
      { skills: { Point01: 1, Point02: 1, Point03: 1, Point04: 1 } },
      { level: 80, ascension: 6, skills: { Point01: 6, Point02: 10, Point03: 10, Point04: 10 } },
    );
    const n = normalizePlan(stored, sparxieCosts);
    expect(n.current.skills.Point22).toBe(1);
    expect(n.target.skills.Point22).toBe(1);
    expect(n.target.skills.Point02).toBe(10);
  });
});

describe("creditBreakdown", () => {
  const credits = { ascension: 308_000, level: 579_792, skills: 2_197_500, traces: 802_500 };

  it("suma solo los sumandos pedidos", () => {
    const r = creditBreakdown(credits, ["ascension", "level"]);
    expect(r.total).toBe(887_792);
    expect(r.parts).toEqual([
      { label: "ascensión", value: 308_000 },
      { label: "nivel", value: 579_792 },
    ]);
  });

  it("con los cuatro suma el total y usa las etiquetas en español", () => {
    const r = creditBreakdown(credits, ["ascension", "level", "skills", "traces"]);
    expect(r.total).toBe(3_887_792);
    expect(r.parts.map((p) => p.label)).toEqual(["ascensión", "nivel", "habilidades", "rastros"]);
  });

  it("habilidades y rastros se separan", () => {
    const r = creditBreakdown(credits, ["skills", "traces"]);
    expect(r.total).toBe(3_000_000);
    expect(r.parts).toEqual([
      { label: "habilidades", value: 2_197_500 },
      { label: "rastros", value: 802_500 },
    ]);
  });

  it("omite los sumandos en 0", () => {
    const r = creditBreakdown({ ascension: 0, level: 20, skills: 0, traces: 0 }, [
      "ascension",
      "level",
      "skills",
      "traces",
    ]);
    expect(r.total).toBe(20);
    expect(r.parts).toEqual([{ label: "nivel", value: 20 }]);
  });

  it("con todo en 0 el total es 0 y no hay sumandos", () => {
    expect(creditBreakdown({ ascension: 0, level: 0, skills: 0, traces: 0 }, [
        "ascension",
        "level",
        "skills",
        "traces",
      ]),
    ).toEqual({ total: 0, parts: [] });
  });
});
