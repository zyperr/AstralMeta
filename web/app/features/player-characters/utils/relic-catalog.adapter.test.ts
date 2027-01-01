import { describe, expect, it, vi } from "vitest";
import { AFFIXES_API, BUILDS_API, RELICS_API, SETS_API } from "./__fixtures__/relic-catalog";
import { toRecommendedRelics, toRelicCatalog } from "./relic-catalog.adapter";

describe("catálogo de reliquias compactado (GET /relics, /relics/sets y /relics/affixes)", () => {
  const catalog = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;

  it("las piezas con su ranura, rareza, tope de nivel, grupos, nombre e ícono", () => {
    expect(catalog.pieces).toHaveLength(RELICS_API.length);
    expect(catalog.pieces.find((p) => p.id === 61083)).toEqual({
      id: 61083,
      setId: 108,
      slot: "BODY",
      rarity: 5,
      maxLevel: 15,
      mainGroup: 53,
      subGroup: 5,
      name: "Traje del genio",
      icon: "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/relic/108_2.png",
    });
  });

  it("los sets, y los afijos con base, paso y pasos por mejora", () => {
    expect(catalog.sets.find((s) => s.id === 309)).toMatchObject({ name: "Arena rutilante", isPlanar: true });
    expect(catalog.mains.find((m) => m.group === 53 && m.affixId === 5)).toEqual({
      group: 53,
      affixId: 5,
      property: "CriticalDamageBase",
      name: "Daño CRIT",
      isPercent: true,
      base: 0.10368,
      step: 0.036288,
    });
    expect(catalog.subs.find((s) => s.group === 5 && s.affixId === 8)).toMatchObject({ property: "CriticalChance", stepsPerUpgrade: 2 });
  });

  it("no manda al navegador lo que el editor no usa (descripciones, bonus)", () => {
    expect(JSON.stringify(catalog)).not.toContain("desc_two");
    expect(Object.keys(catalog.sets[0]).sort()).toEqual(["icon", "id", "isPlanar", "name"]);
  });

  it("una pieza de una ranura desconocida o sin datos se omite con aviso; un cuerpo desconocido da null", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const odd = toRelicCatalog([...RELICS_API, { ...RELICS_API[0], id: 1, type: "TAIL" }, { id: "x" }], SETS_API, AFFIXES_API)!;
    expect(odd.pieces).toHaveLength(RELICS_API.length);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    expect(toRelicCatalog({}, SETS_API, AFFIXES_API)).toBeNull();
    expect(toRelicCatalog(RELICS_API, [], AFFIXES_API)).toBeNull();
    expect(toRelicCatalog(RELICS_API, SETS_API, { principales: [] })).toBeNull();
  });
});

describe("build recomendada de GET /characters/:id (L37, L48)", () => {
  it("el primer set por prioridad S, A, B y después por posición, no por el orden de la lista", () => {
    const rec = toRecommendedRelics(BUILDS_API);
    expect(rec.cavern).toEqual({ setId: 101, name: "Transeúnte de la nube pasajera", priority: "S" });
    expect(rec.planar).toEqual({ setId: 309, name: "Arena rutilante", priority: "S" });
  });

  it("los stats principales por ranura, en su orden", () => {
    const rec = toRecommendedRelics(BUILDS_API);
    expect(rec.mainStats.BODY).toEqual(["CriticalChanceBase", "CriticalDamageBase"]);
    expect(rec.mainStats.HEAD).toEqual(["HPDelta"]);
  });

  it("si solo hay una A, esa es la elegida", () => {
    const rec = toRecommendedRelics({ ...BUILDS_API, relic_sets: [BUILDS_API.relic_sets[0]] });
    expect(rec.cavern).toMatchObject({ setId: 108, priority: "A" });
  });

  it("sin builds (o con otra forma) no hay recomendación", () => {
    expect(toRecommendedRelics(null)).toEqual({ cavern: null, planar: null, mainStats: {} });
    expect(toRecommendedRelics({ relic_sets: [], planars: [], main_stats: [] })).toEqual({ cavern: null, planar: null, mainStats: {} });
    expect(toRecommendedRelics({ relic_sets: [{ priority: "Z", position: 1, set: { id: 1 } }] }).cavern).toBeNull();
  });
});
