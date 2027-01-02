import { describe, expect, it, vi } from "vitest";
import { ASSET_BASE } from "../../../core/utils/assets";
import { BUILDS_API } from "./__fixtures__/relic-catalog";
import { toEditorCatalog, toEditorCones, toPickerCharacters } from "./editor.adapter";

const node = (id: number, anchor: string, over: Record<string, unknown> = {}) => ({
  id,
  anchor,
  max_level: 1,
  pre_points: [],
  levels: [{ level: 0, promotion: 0 }],
  icon: null,
  ...over,
});

const body = (over: Record<string, unknown> = {}) => ({
  id: 1102,
  name: "Seele",
  rarity: 5,
  path: "Rogue",
  element: "Quantum",
  icon: "icon/character/1102.png",
  preview: "image/character_preview/1102.png",
  portrait: "image/character_portrait/1102.png",
  alt_icon: null,
  alt_preview: null,
  alt_portrait: null,
  skill_trees: [
    node(1102001, "Point01", { max_level: 6, levels: [0, 2, 3, 4, 5, 6].map((promotion) => ({ level: 0, promotion })) }),
    node(1102101, "Point06", { levels: [{ level: 0, promotion: 2 }] }),
    node(1102202, "Point10", { pre_points: [1102101], levels: [{ level: 0, promotion: 2 }] }),
    node(1102209, "Point17", { pre_points: [1102202], levels: [{ level: 75, promotion: 0 }] }),
    node(11102001, "Point01", { max_level: 6 }),
    node(99999999, "Point01"),
    node(1102301, "Extra"),
  ],
  ranks: [{ rank: 1, name: "Uno", desc: "Efecto", params: [], icon: null }],
  builds: {
    light_cones: [
      { priority: "A", position: 1, light_cone: { id: 21001 } },
      { priority: "S", position: 3, light_cone: { id: 23003 } },
      { priority: "S", position: 2, light_cone: { id: 23002 } },
    ],
  },
  ...over,
});

describe("catálogo del editor (GET /characters/:id)", () => {
  it("el personaje, sus dos versiones del árbol con requisitos por nivel y el cono recomendado", () => {
    const catalog = toEditorCatalog(body(), 1102)!;
    expect(catalog.character).toMatchObject({
      id: 1102,
      name: "Seele",
      path: "hunt",
      apiPath: "Rogue",
      element: "quantum",
      rarity: 5,
      isTrailblazer: false,
      icon: `${ASSET_BASE}icon/character/1102.png`,
      portrait: `${ASSET_BASE}image/character_preview/1102.png`,
      altIcon: null,
    });
    // Los nodos de otro personaje o con un anchor desconocido no entran.
    expect(catalog.traces.map((t) => t.id)).toEqual([1102001, 1102101, 1102202, 1102209, 11102001]);
    expect(catalog.traces[0].levels).toEqual([0, 2, 3, 4, 5, 6].map((promotion) => ({ level: 0, promotion })));
    expect(catalog.traces[3]).toMatchObject({ preIds: [1102202], levels: [{ level: 75, promotion: 0 }], maxLevel: 1 });
    expect(catalog.eidolons).toHaveLength(1);
    // Todos los recomendados, de mejor a peor: S, A y B, y por posición (no por el orden de la lista).
    expect(catalog.recommendedCones).toEqual([
      { id: 23002, priority: "S", position: 2 },
      { id: 23003, priority: "S", position: 3 },
      { id: 21001, priority: "A", position: 1 },
    ]);
  });

  it("sin builds no hay conos recomendados; uno solo de prioridad A o B también cuenta (L50)", () => {
    expect(toEditorCatalog(body({ builds: null }), 1102)!.recommendedCones).toEqual([]);
    expect(toEditorCatalog(body({ builds: { light_cones: [{ priority: "B", position: 1, light_cone: { id: 1 } }] } }), 1102)!.recommendedCones).toEqual([{ id: 1, priority: "B", position: 1 }]);
    expect(toEditorCatalog(body({ builds: { light_cones: [{ priority: "Z", position: 1, light_cone: { id: 1 } }] } }), 1102)!.recommendedCones).toEqual([]);
    const without: Record<string, unknown> = body();
    delete without.builds;
    expect(toEditorCatalog(without, 1102)!.recommendedCones).toEqual([]);
    expect(toEditorCatalog(without, 1102)!.recommendedRelics).toEqual({ cavern: null, planar: null, mainStats: {} });
  });

  it("los sets y stats principales recomendados salen de las mismas builds (T10b)", () => {
    const catalog = toEditorCatalog(body({ builds: BUILDS_API }), 1102)!;
    expect(catalog.recommendedRelics.cavern).toMatchObject({ setId: 101, priority: "S" });
    expect(catalog.recommendedRelics.planar).toMatchObject({ setId: 309 });
    expect(catalog.recommendedRelics.mainStats.FOOT).toEqual(["SpeedDelta", "AttackAddedRatio"]);
  });

  it("el Trazacaminos: se reconoce por su arte femenino y se nombra con su vía", () => {
    const catalog = toEditorCatalog(
      body({ id: 8005, name: "{NICKNAME}", path: "Shaman", alt_icon: "icon/character/8006.png", alt_preview: "image/character_preview/8006.png", skill_trees: [node(8005001, "Point01")] }),
      8005,
    )!;
    expect(catalog.character).toMatchObject({
      isTrailblazer: true,
      name: "Trazacaminos (Armonía)",
      altIcon: `${ASSET_BASE}icon/character/8006.png`,
      altPortrait: `${ASSET_BASE}image/character_preview/8006.png`,
    });
  });

  it("un cuerpo que no es el personaje pedido, o sin vía conocida, no se reconoce", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(toEditorCatalog(body(), 1103)).toBeNull();
    expect(toEditorCatalog(body({ path: "Nueva" }), 1102)).toBeNull();
    expect(toEditorCatalog(body({ element: "Nuevo" }), 1102)).toBeNull();
    expect(toEditorCatalog({ id: 1102 }, 1102)).toBeNull();
    expect(toEditorCatalog(null, 1102)).toBeNull();
    warn.mockRestore();
  });
});

describe("conos de la vía (GET /light-cones?path=)", () => {
  const cone = (id: number, name: string, rarity: number, path = "Rogue") => ({
    id, name, rarity, path, icon: `icon/light_cone/${id}.png`, desc: "x".repeat(50), promotions: {}, superimpositions: {},
  });

  it("solo lo justo para elegir, de la vía pedida, de mayor a menor rareza y por nombre", () => {
    const cones = toEditorCones({ data: [cone(1, "Zeta", 4), cone(2, "Alfa", 5), cone(3, "Otra vía", 5, "Mage"), cone(4, "Beta", 5)], meta: {} }, "Rogue")!;
    expect(cones).toEqual([
      { id: 2, name: "Alfa", rarity: 5, icon: `${ASSET_BASE}icon/light_cone/2.png` },
      { id: 4, name: "Beta", rarity: 5, icon: `${ASSET_BASE}icon/light_cone/4.png` },
      { id: 1, name: "Zeta", rarity: 4, icon: `${ASSET_BASE}icon/light_cone/1.png` },
    ]);
    expect(Object.keys(cones[0])).not.toContain("desc");
  });

  it("un cono malformado se omite; un cuerpo desconocido da null", () => {
    expect(toEditorCones({ data: [cone(1, "Uno", 5), { id: "x" }, null] }, "Rogue")).toHaveLength(1);
    expect(toEditorCones({ nada: 1 }, "Rogue")).toBeNull();
  });
});

describe("selector de personajes (GET /characters)", () => {
  const item = (id: number, name: string, rarity: number, over: Record<string, unknown> = {}) => ({
    id, name, rarity, path: "Rogue", element: "Quantum", icon: `icon/character/${id}.png`, preview: "x", ...over,
  });

  it("usa el ícono, ordena por rareza y nombre y nombra al Trazacaminos con su vía", () => {
    const list = toPickerCharacters({
      data: [item(1, "Bronya", 5, { path: "Shaman", element: "Wind" }), item(2, "Hook", 4, { element: "Fire", path: "Warrior" }), item(8005, "{NICKNAME}", 5, { path: "Shaman", element: "Wind" })],
    })!;
    expect(list.map((c) => c.name)).toEqual(["Bronya", "Trazacaminos (Armonía)", "Hook"]);
    expect(list[0]).toEqual({ id: 1, name: "Bronya", rarity: 5, element: "wind", path: "harmony", icon: `${ASSET_BASE}icon/character/1.png` });
  });

  it("un personaje con vía o elemento nuevos se omite, con aviso, sin romper la lista", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const list = toPickerCharacters({ data: [item(1, "Uno", 5), item(2, "Dos", 5, { path: "Nueva" }), item(3, "Tres", 5, { element: "Nuevo" })] })!;
    expect(list.map((c) => c.id)).toEqual([1]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("un cuerpo desconocido da null", () => {
    expect(toPickerCharacters({})).toBeNull();
  });
});
