import { describe, expect, it } from "vitest";
import { toCharacterCatalog } from "./catalog.adapter";

const BASE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/";

const tree = (id: number, anchor: string, over: Record<string, unknown> = {}) => ({
  id,
  anchor,
  pre_points: [],
  max_level: 1,
  icon: `${BASE}icon/skill/${id}.png`,
  name: null,
  desc: null,
  params: [],
  levels: [{ level: 0, promotion: 0, materials: [] }],
  ...over,
});

const body = (over: Record<string, unknown> = {}) => ({
  id: 1102,
  skill_trees: [
    tree(1102001, "Point01", { max_level: 6 }),
    tree(1102101, "Point06", { name: "Sombra nocturna", desc: "Aumenta el daño un #1[i]%.", params: [[0.15]], levels: [{ level: 0, promotion: 2, materials: [] }] }),
    tree(1102202, "Point10", { pre_points: [1102101], levels: [{ level: 0, promotion: 2, properties: [{ type: "AttackAddedRatio", value: 0.04 }], materials: [] }] }),
    tree(11102001, "Point01", { max_level: 6 }),
  ],
  ranks: [
    { id: 110201, rank: 1, name: "Rastro de sangre", desc: "Daño #1[i]%.", params: [0.2], icon: `${BASE}icon/skill/1102_rank1.png`, level_up_skills: {} },
    { id: 110202, rank: 2, name: "Desde la sombra", desc: "x", params: [], icon: "https://evil.example/x.png", level_up_skills: {} },
  ],
  ...over,
});

describe("toCharacterCatalog (GET /characters/:id, solo lo que usa el detalle)", () => {
  it("toma el set normal cuando el personaje no está mejorado", () => {
    const catalog = toCharacterCatalog(body(), 1102, null);
    expect(catalog?.traces.map((t) => t.id)).toEqual([1102001, 1102101, 1102202]);
  });

  it("toma el set mejorado cuando el personaje guardado lo está", () => {
    const catalog = toCharacterCatalog(body(), 1102, 11102);
    expect(catalog?.traces.map((t) => t.id)).toEqual([11102001]);
  });

  it("convierte cada nodo", () => {
    const [skill, major, minor] = toCharacterCatalog(body(), 1102, null)?.traces ?? [];
    expect(skill).toMatchObject({ id: 1102001, anchor: 1, preIds: [], maxLevel: 6, name: null, requiredPromotion: 0 });
    expect(major).toMatchObject({ anchor: 6, name: "Sombra nocturna", params: [0.15], requiredPromotion: 2, icon: `${BASE}icon/skill/1102101.png` });
    expect(minor).toMatchObject({ anchor: 10, preIds: [1102101], properties: [{ type: "AttackAddedRatio", value: 0.04 }] });
  });

  it("los Eidolones salen ordenados y con el ícono solo si es del repositorio de recursos", () => {
    const { eidolons } = toCharacterCatalog(body(), 1102, null) ?? { eidolons: [] };
    expect(eidolons.map((e) => e.rank)).toEqual([1, 2]);
    expect(eidolons[0]).toMatchObject({ name: "Rastro de sangre", desc: "Daño #1[i]%.", params: [0.2] });
    expect(eidolons[1].icon).toBeNull();
  });

  it("ignora un nodo con anchor desconocido y lo avisa", () => {
    const set = body({ skill_trees: [tree(1102001, "Point01"), tree(1102999, "Otro")] });
    expect(toCharacterCatalog(set, 1102, null)?.traces.map((t) => t.id)).toEqual([1102001]);
  });

  it("sin ranks devuelve Eidolones vacíos", () => {
    expect(toCharacterCatalog(body({ ranks: undefined }), 1102, null)?.eidolons).toEqual([]);
  });

  it.each([["texto"], [null], [[]], [{}], [{ skill_trees: "x" }]])("rechaza %j", (value) => {
    expect(toCharacterCatalog(value, 1102, null)).toBeNull();
  });
});
