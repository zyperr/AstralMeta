import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  activationPlan,
  ascensionRange,
  checkBuild,
  isInitialNode,
  maxTraces,
  minPromotion,
  promotionChoices,
  reachableLevel,
  trimTraces,
  versionNodes,
  withInitialTraces,
  type RuleNode,
} from "./build-rules";

/** Los mismos casos que corre el backend contra `validarBuild` (backend/test/fixtures). */
interface SharedCases {
  catalogo: {
    personajes: Record<string, { name: string; path: string; altIcon: string | null }>;
    conos: Record<string, string>;
    arboles: Record<string, { id: number; max_level: number; pre_points: number[]; levels: { level: number; promotion: number }[] }[]>;
  };
  casos: {
    nombre: string;
    personaje: number;
    cuerpo: {
      nivel: number;
      ascension?: number;
      eidolon?: number;
      mejoradoId?: number | null;
      varianteId?: number;
      trazas?: { pointId: number; nivel: number }[];
      conoDeLuz?: { id: number; nivel: number; ascension?: number; superposicion?: number } | null;
    };
    esperado: { campos: string[]; trazas?: { pointId: number; nivel: number }[] };
  }[];
}

const shared: SharedCases = JSON.parse(
  readFileSync(new URL("../../../../../backend/test/fixtures/build-rules.cases.json", import.meta.url), "utf8"),
);

const nodesOf = (characterId: number): RuleNode[] =>
  (shared.catalogo.arboles[characterId] ?? []).map((n) => ({
    id: n.id,
    maxLevel: n.max_level,
    preIds: n.pre_points,
    levels: n.levels,
  }));

describe("reglas de la build: los casos compartidos con el backend", () => {
  it.each(shared.casos.map((c) => [c.nombre, c] as const))("%s", (_name, caso) => {
    const base = shared.catalogo.personajes[caso.personaje];
    const nodes = nodesOf(caso.personaje);
    const body = caso.cuerpo;
    const problems = checkBuild({
      characterId: caso.personaje,
      variantId: body.varianteId ?? caso.personaje,
      isTrailblazer: base.altIcon !== null,
      level: body.nivel,
      promotion: body.ascension ?? minPromotion(body.nivel),
      eidolon: body.eidolon ?? 0,
      enhancedId: body.mejoradoId ?? null,
      traces: (body.trazas ?? []).map((t) => ({ pointId: t.pointId, level: t.nivel })),
      cone: body.conoDeLuz
        ? {
            id: body.conoDeLuz.id,
            level: body.conoDeLuz.nivel,
            promotion: body.conoDeLuz.ascension ?? minPromotion(body.conoDeLuz.nivel),
            superimposition: body.conoDeLuz.superposicion ?? 1,
          }
        : null,
      nodes,
      coneIds: new Set(
        Object.entries(shared.catalogo.conos)
          .filter(([, path]) => path === base.path)
          .map(([id]) => Number(id)),
      ),
    });

    expect([...new Set(problems.map((p) => p.campo))].sort()).toEqual(caso.esperado.campos);
    if (caso.esperado.campos.length === 0) {
      const traces = withInitialTraces(
        versionNodes(nodes, caso.personaje, body.mejoradoId != null),
        (body.trazas ?? []).map((t) => ({ pointId: t.pointId, level: t.nivel })),
      );
      expect(traces.map((t) => ({ pointId: t.pointId, nivel: t.level }))).toEqual(caso.esperado.trazas);
    }
  });
});

describe("nivel y ascensión", () => {
  it("cada ascensión admite su rango: A0 1-20, A1 20-30 … A6 70-80", () => {
    expect([0, 1, 2, 5, 6].map(ascensionRange)).toEqual([[1, 20], [20, 30], [30, 40], [60, 70], [70, 80]]);
  });

  it("la menor ascensión de un nivel", () => {
    expect([1, 20, 21, 30, 31, 40, 60, 70, 71, 80].map(minPromotion)).toEqual([0, 0, 1, 1, 2, 2, 4, 5, 6, 6]);
  });

  it("los niveles 20 a 70 compartidos por dos ascensiones ofrecen las dos; el resto, una", () => {
    expect(promotionChoices(20)).toEqual([0, 1]);
    expect(promotionChoices(70)).toEqual([5, 6]);
    expect(promotionChoices(21)).toEqual([1]);
    expect(promotionChoices(1)).toEqual([0]);
    expect(promotionChoices(80)).toEqual([6]);
  });
});

describe("trazas", () => {
  const nodes = nodesOf(1001).filter((n) => n.id < 10_000_000);
  const ids = (list: { pointId: number }[]) => list.map((t) => t.pointId);

  it("una traza llega hasta el último nivel cuyos requisitos se cumplen", () => {
    const skill = nodes.find((n) => n.id === 1001001)!;
    expect(reachableLevel(skill, 80, 6)).toBe(6);
    expect(reachableLevel(skill, 40, 2)).toBe(2);
    expect(reachableLevel(skill, 1, 0)).toBe(1);
    const major = nodes.find((n) => n.id === 1001101)!;
    expect(reachableLevel(major, 80, 1)).toBe(0);
    expect(reachableLevel(major, 30, 2)).toBe(1);
    const byLevel = nodes.find((n) => n.id === 1001202)!;
    expect(reachableLevel(byLevel, 74, 6)).toBe(0);
    expect(reachableLevel(byLevel, 75, 6)).toBe(1);
  });

  it("las iniciales no piden nada ni tienen previas", () => {
    expect(nodes.filter(isInitialNode).map((n) => n.id)).toEqual([1001001, 1001002, 1001007]);
  });

  it("todas al máximo: lo que se alcanza, respetando las previas", () => {
    expect(maxTraces(nodes, 80, 6).map((t) => [t.pointId, t.level])).toEqual([
      [1001001, 6], [1001002, 10], [1001007, 1], [1001101, 1], [1001102, 1], [1001201, 1], [1001202, 1], [1001203, 1],
    ]);
    // A2: la traza que pide ascensión 4 no entra, ni nada que dependa de ella.
    expect(ids(maxTraces(nodes, 40, 2))).toEqual([1001001, 1001002, 1001007, 1001101, 1001201, 1001203]);
  });

  it("bajar el nivel recorta lo que ya no se alcanza, con sus dependientes, y dice cuánto bajó", () => {
    const full = maxTraces(nodes, 80, 6);
    const { traces, changed } = trimTraces(nodes, full, 40, 2);
    expect(traces).toEqual(maxTraces(nodes, 40, 2));
    expect(changed).toEqual(
      expect.arrayContaining([
        { pointId: 1001001, was: 6 },
        { pointId: 1001002, was: 10 },
        { pointId: 1001102, was: 1 },
        { pointId: 1001202, was: 1 },
      ]),
    );
    expect(changed.find((c) => c.pointId === 1001101)).toBeUndefined();
  });

  it("sin cambios de alcance, recortar no toca nada", () => {
    const full = maxTraces(nodes, 80, 6);
    expect(trimTraces(nodes, full, 80, 6)).toEqual({ traces: full, changed: [] });
  });

  it("recortar no inventa ni borra lo que el catálogo no conoce", () => {
    const stored = [{ pointId: 999, level: 3 }, ...maxTraces(nodes, 80, 6)];
    expect(trimTraces(nodes, stored, 80, 6).traces).toEqual(stored);
  });

  it("activar una traza activa también sus previas si se alcanzan; si no, dice cuál lo impide", () => {
    const initial = withInitialTraces(nodes, []);
    expect(activationPlan(nodes, initial, 1001201, 80, 6)).toEqual({ ok: true, ids: [1001101, 1001201] });
    expect(activationPlan(nodes, initial, 1001201, 80, 1)).toEqual({ ok: false, reason: "locked", blockedBy: 1001101 });
    expect(activationPlan(nodes, initial, 1001202, 70, 5)).toEqual({ ok: false, reason: "locked", blockedBy: 1001202 });
  });
});
