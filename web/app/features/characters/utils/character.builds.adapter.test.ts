import { afterEach, describe, expect, it, vi } from "vitest";
import { ASSET_BASE } from "../../../core/utils/assets";
import type { CharacterBuildsApi } from "../interfaces/character.interface";
import example from "./__fixtures__/builds-example.json";
import { toCharacterBuilds } from "./character.builds.adapter";

/** Copia profunda del ejemplo, para modificarla sin afectar a otros tests. */
function fixture(): CharacterBuildsApi {
  return structuredClone(example) as unknown as CharacterBuildsApi;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("toCharacterBuilds: casos vacíos", () => {
  it("devuelve null si el campo falta o es null", () => {
    expect(toCharacterBuilds(undefined)).toBeNull();
    expect(toCharacterBuilds(null)).toBeNull();
  });

  it("devuelve null si las tres listas están vacías", () => {
    const api = fixture();
    api.light_cones = [];
    api.relic_sets = [];
    api.planars = [];
    expect(toCharacterBuilds(api)).toBeNull();
  });
});

describe("toCharacterBuilds: conos de luz", () => {
  it("resuelve el icono con ASSET_BASE y conserva el orden", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.lightCones.map((cone) => cone.id)).toEqual([23001, 21001]);
    expect(builds?.lightCones[0]).toMatchObject({
      priority: "S",
      name: "En la noche",
      rarity: 5,
      path: "hunt",
      icon: `${ASSET_BASE}icon/light_cone/23001.png`,
      portrait: `${ASSET_BASE}image/light_cone_portrait/23001.png`,
      stats: { hp: 1058.4, atk: 582.12, def: 463.05 },
    });
    expect(builds?.lightCones[1].stats).toBeNull();
  });

  it("recorta la nota y convierte la vacía en null", () => {
    const api = fixture();
    api.light_cones[1].note = "   ";
    const builds = toCharacterBuilds(api);
    expect(builds?.lightCones[0].note).toBe("Su pasiva potencia el daño tras derrotar a un enemigo.");
    expect(builds?.lightCones[1].note).toBeNull();
  });

  it("descarta con aviso los conos con prioridad, vía o rareza no reconocidas", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    api.light_cones[0].priority = "Z";
    api.light_cones[1].light_cone.path = "Desconocida";
    expect(toCharacterBuilds(api)?.lightCones).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);

    const rare = fixture();
    rare.light_cones[0].light_cone.rarity = 2;
    expect(toCharacterBuilds(rare)?.lightCones.map((cone) => cone.id)).toEqual([21001]);
  });
});

describe("toCharacterBuilds: sets de reliquias", () => {
  it("resuelve el icono con ASSET_BASE y conserva el orden", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.relicSets.map((set) => set.id)).toEqual([102, 105]);
    expect(builds?.relicSets[0].icon).toBe(`${ASSET_BASE}icon/relic/102.png`);
    expect(builds?.relicSets[0].note).toBe("Prioriza la velocidad antes de buscar daño crítico.");
    expect(builds?.relicSets[0].twoPiece.impacts[0]).toEqual({
      kind: "percent_of_base",
      stat: "atk",
      percent: 12,
      base: 1222.45,
      gained: 146.69,
      applies: true,
      element: null,
    });
  });

  it("mapea el elemento del daño elemental", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.relicSets[1].twoPiece.impacts[0]).toMatchObject({
      kind: "element_damage",
      applies: false,
      element: "fire",
    });
  });

  it("conserva el 4 piezas condicional con impacts []", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.relicSets[1].fourPiece).toEqual({
      desc: "Al usar la definitiva, el daño de ataque aumenta un 12% durante 2 turnos.",
      impacts: [],
    });
  });

  it("el ornamento planetario no tiene 4 piezas", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.planars[0].fourPiece).toBeNull();
    expect(builds?.planars[0].twoPiece.impacts[0]).toMatchObject({
      kind: "percent_points",
      stat: "crit_rate",
      percent: 8,
    });
  });

  it("fourPiece es null si desc_four viene vacío en un set no planar", () => {
    const api = fixture();
    api.relic_sets[0].set.desc_four = "";
    api.relic_sets[1].set.desc_four = null;
    const builds = toCharacterBuilds(api);
    expect(builds?.relicSets[0].fourPiece).toBeNull();
    expect(builds?.relicSets[1].fourPiece).toBeNull();
  });

  it("descarta con aviso los sets con prioridad inválida", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    api.relic_sets[0].priority = "X";
    expect(toCharacterBuilds(api)?.relicSets.map((set) => set.id)).toEqual([105]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("un kind desconocido pasa a unknown y los impactos que no son objetos se filtran", () => {
    const api = fixture();
    const impacts = api.relic_sets[0].impact.two as unknown[];
    impacts[0] = { ...(impacts[0] as object), kind: "otro", element: "Marte" };
    impacts.push(null, "texto");
    const impact = toCharacterBuilds(api)?.relicSets[0].twoPiece.impacts;
    expect(impact).toHaveLength(1);
    expect(impact?.[0]).toMatchObject({ kind: "unknown", element: null });
  });
});

describe("toCharacterBuilds: piezas de los sets", () => {
  it("mapea ranura, nombre, icono con ASSET_BASE y rareza", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.relicSets[0].pieces).toHaveLength(4);
    expect(builds?.relicSets[0].pieces[0]).toEqual({
      slot: "HEAD",
      name: "Sombrero con espiga silvestre de la pistolera",
      icon: `${ASSET_BASE}icon/relic/102_0.png`,
      rarity: 5,
    });
    expect(builds?.planars[0].pieces.map((piece) => piece.slot)).toEqual(["NECK", "OBJECT"]);
  });

  it("deja pieces en [] si la API no lo trae (backend viejo)", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.relicSets[1].pieces).toEqual([]);

    const api = fixture();
    api.planars[0].set.pieces = null as unknown as undefined;
    expect(toCharacterBuilds(api)?.planars[0].pieces).toEqual([]);
  });

  it("descarta las piezas con ranura desconocida o sin nombre", () => {
    const api = fixture();
    const pieces = api.relic_sets[0].set.pieces!;
    pieces[0].slot = "CABEZA";
    pieces[1].name = "  ";
    const result = toCharacterBuilds(api)?.relicSets[0].pieces;
    expect(result?.map((piece) => piece.slot)).toEqual(["BODY", "FOOT"]);
  });

  it("una rareza no reconocida pasa a null", () => {
    const api = fixture();
    api.relic_sets[0].set.pieces![0].rarity = 9;
    const pieces = toCharacterBuilds(api)?.relicSets[0].pieces;
    expect(pieces?.[0].rarity).toBeNull();
    expect(pieces?.[1].rarity).toBe(5);
  });

  it("sin icono deja la URL vacía", () => {
    const api = fixture();
    api.relic_sets[0].set.pieces![0].icon = "";
    expect(toCharacterBuilds(api)?.relicSets[0].pieces[0].icon).toBe("");
  });
});

describe("toCharacterBuilds: base del cálculo", () => {
  it("busca el nombre del cono base entre los conos recomendados", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds).toMatchObject({
      level: 80,
      basisLightConeName: "En la noche",
      hasCharacterStats: true,
    });
  });

  it("deja el nombre en null si no hay cono base o no está en la lista", () => {
    const sinCono = fixture();
    sinCono.basis.light_cone_id = null;
    expect(toCharacterBuilds(sinCono)?.basisLightConeName).toBeNull();

    const ausente = fixture();
    ausente.basis.light_cone_id = 99999;
    expect(toCharacterBuilds(ausente)?.basisLightConeName).toBeNull();
  });

  it("hasCharacterStats es false sin estadísticas del personaje", () => {
    const api = fixture();
    api.basis.character = null;
    expect(toCharacterBuilds(api)?.hasCharacterStats).toBe(false);
  });

  it("si tras filtrar no queda nada devuelve null", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    api.light_cones[0].priority = "Z";
    api.light_cones[1].priority = "Z";
    api.relic_sets = [];
    api.planars = [];
    expect(toCharacterBuilds(api)).toBeNull();
  });
});

describe("toCharacterBuilds: parche", () => {
  it("lo toma recortado de la respuesta", () => {
    const api = fixture();
    api.patch = " 3.8 ";
    expect(toCharacterBuilds(api)?.patch).toBe("3.8");
  });

  it("es null si la respuesta no trae el campo (backend viejo)", () => {
    const api = fixture();
    delete api.patch;
    expect(toCharacterBuilds(api)?.patch).toBeNull();
  });

  it.each([null, "", "   ", 3.8])("es null si viene %j", (patch) => {
    const api = fixture();
    api.patch = patch as unknown as string;
    expect(toCharacterBuilds(api)?.patch).toBeNull();
  });
});

describe("toCharacterBuilds: estadísticas principales", () => {
  it("mapea las seis ranuras en el orden de la API", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.mainStats.map((stat) => stat.slot)).toEqual([
      "HEAD",
      "HAND",
      "BODY",
      "FOOT",
      "NECK",
      "OBJECT",
    ]);
  });

  it("una ranura con una sola opción", () => {
    const builds = toCharacterBuilds(fixture());
    expect(builds?.mainStats[0]).toEqual({
      slot: "HEAD",
      options: [
        {
          type: "HPDelta",
          name: "PV",
          isPercent: false,
          valueAt15: 705.6,
          impact: {
            kind: "flat",
            stat: "hp",
            percent: null,
            base: null,
            gained: 705.6,
            applies: true,
            element: null,
          },
        },
      ],
    });
  });

  it("una ranura con dos opciones las conserva en orden", () => {
    const body = toCharacterBuilds(fixture())?.mainStats[2];
    expect(body?.slot).toBe("BODY");
    expect(body?.options.map((option) => option.type)).toEqual([
      "CriticalChanceBase",
      "CriticalDamageBase",
    ]);
    expect(body?.options[0]).toEqual({
      type: "CriticalChanceBase",
      name: "Prob. CRIT",
      isPercent: true,
      valueAt15: 0.324,
      impact: {
        kind: "percent_points",
        stat: "crit_rate",
        percent: 32.4,
        base: null,
        gained: null,
        applies: true,
        element: null,
      },
    });
    expect(body?.options[1]).toMatchObject({
      name: "Daño CRIT",
      valueAt15: 0.648,
      impact: { kind: "percent_points", stat: "crit_dmg", percent: 64.8 },
    });
  });

  it("acepta el impacto plano y mapea el elemento del daño elemental", () => {
    const stats = toCharacterBuilds(fixture())?.mainStats;
    expect(stats?.[0].options[0].impact).toMatchObject({ kind: "flat", stat: "hp", gained: 705.6 });
    expect(stats?.[4].options[0].impact).toMatchObject({
      kind: "element_damage",
      element: "quantum",
    });
  });

  it("la base de la cuerda coincide con la ATQ base del cálculo", () => {
    const api = fixture();
    const sum = api.basis.character!.atk + api.basis.light_cone!.atk;
    expect(toCharacterBuilds(api)?.mainStats[5].options[0].impact.base).toBeCloseTo(sum, 2);
  });

  it("es [] si main_stats falta, es null o viene vacío", () => {
    const sin = fixture();
    delete sin.main_stats;
    expect(toCharacterBuilds(sin)?.mainStats).toEqual([]);
    const nulo = fixture();
    nulo.main_stats = null;
    expect(toCharacterBuilds(nulo)?.mainStats).toEqual([]);
    const vacio = fixture();
    vacio.main_stats = [];
    expect(toCharacterBuilds(vacio)?.mainStats).toEqual([]);
  });

  it("descarta con aviso las ranuras desconocidas y las ranuras sin opciones válidas", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    api.main_stats![0].slot = "CABEZA";
    (api.main_stats![1].options[0] as unknown as { value_at_15: unknown }).value_at_15 = "705";
    expect(toCharacterBuilds(api)?.mainStats.map((stat) => stat.slot)).toEqual([
      "BODY",
      "FOOT",
      "NECK",
      "OBJECT",
    ]);
    // ranura desconocida + opción inválida + ranura que quedó sin opciones
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it("descarta con aviso solo la opción inválida y conserva las demás de la ranura", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    (api.main_stats![2].options[0] as unknown as { value_at_15: unknown }).value_at_15 = null;
    const body = toCharacterBuilds(api)?.mainStats[2];
    expect(body?.options.map((option) => option.type)).toEqual(["CriticalDamageBase"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("una ranura con options vacío se descarta", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = fixture();
    api.main_stats![0].options = [];
    expect(toCharacterBuilds(api)?.mainStats.map((stat) => stat.slot)).not.toContain("HEAD");
  });

  it("tolera la forma anterior (sin options) tratándola como una opción", () => {
    const api = fixture();
    const [{ options }] = api.main_stats!;
    api.main_stats = [{ slot: "HEAD", ...options[0] } as never];
    const stats = toCharacterBuilds(api)?.mainStats;
    expect(stats).toHaveLength(1);
    expect(stats?.[0].options).toHaveLength(1);
    expect(stats?.[0].options[0]).toMatchObject({ type: "HPDelta", valueAt15: 705.6 });
  });

  it("un nombre vacío usa el tipo", () => {
    const api = fixture();
    api.main_stats![0].options[0].name = "  ";
    expect(toCharacterBuilds(api)?.mainStats[0].options[0].name).toBe("HPDelta");
  });

  it("sin impacto o con kind desconocido el impacto queda unknown", () => {
    const api = fixture();
    (api.main_stats![0].options[0] as unknown as { impact: unknown }).impact = null;
    api.main_stats![1].options[0].impact.kind = "otro" as never;
    const stats = toCharacterBuilds(api)?.mainStats;
    expect(stats?.[0].options[0].impact.kind).toBe("unknown");
    expect(stats?.[1].options[0].impact.kind).toBe("unknown");
  });
});
