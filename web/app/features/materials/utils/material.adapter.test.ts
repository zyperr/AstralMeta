import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DomainStage,
  MaterialApi,
  MaterialDetailApi,
  MaterialDomainApi,
  MaterialEnemyApi,
  MaterialFilters,
} from "../interfaces/material.interface";
import {
  DEFAULT_FILTERS,
  filtersToSearch,
  parseFilters,
  toMaterial,
  toMaterialDetail,
} from "./material.adapter";
import {
  availabilityLabel,
  defaultStageIndex,
  toRoman,
  worldLevelLabel,
} from "./material.utils";

const toParams = (search: string) =>
  Object.fromEntries(new URLSearchParams(search)) as Record<string, string>;

const api: MaterialApi = {
  id: 110,
  name: "Material de prueba",
  type: "Material",
  subType: "AvatarRank",
  rarity: 5,
  icon: "https://example.com/110.png",
  comeFrom: [],
  description: null,
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("toMaterial", () => {
  it("convierte un material de progresión", () => {
    expect(toMaterial(api)).toMatchObject({ id: 110, group: "AvatarRank", rarity: 5 });
  });

  it("copia la etiqueta de Universo Simulado y, si falta, la deja en false", () => {
    expect(toMaterial({ ...api, simulatedUniverse: true })?.simulatedUniverse).toBe(true);
    expect(toMaterial({ ...api, simulatedUniverse: false })?.simulatedUniverse).toBe(false);
    expect(toMaterial(api)?.simulatedUniverse).toBe(false);
  });

  it("devuelve null para un subtipo ajeno a la progresión", () => {
    expect(toMaterial({ ...api, subType: "Food" })).toBeNull();
    expect(toMaterial({ ...api, subType: null })).toBeNull();
    expect(console.warn).toHaveBeenCalled();
  });

  it("devuelve null si la rareza no está entre 1 y 5", () => {
    expect(toMaterial({ ...api, rarity: 0 })).toBeNull();
    expect(toMaterial({ ...api, rarity: 6 })).toBeNull();
  });
});

const STAGES = [
  { difficulty: 3, worldLevel: 2, enemyLevel: 40, staminaCost: 10 },
  { difficulty: 1, worldLevel: 0, enemyLevel: 16, staminaCost: 10 },
  { difficulty: 2, worldLevel: 1, enemyLevel: 32, staminaCost: 10 },
  { difficulty: 4, worldLevel: 3, enemyLevel: 48, staminaCost: 10 },
];

const domain = (over: Partial<MaterialDomainApi> & { id: number }): MaterialDomainApi => ({
  name: "Cáliz (oro): Flor",
  type: "CALYX_GOLDEN",
  locations: [],
  minWorldLevel: 0,
  maxWorldLevel: null,
  stages: STAGES,
  ...over,
});

const enemy = (over: Partial<MaterialEnemyApi> & { id: number }): MaterialEnemyApi => ({
  name: "Enemigo",
  icon: null,
  rank: "NORMAL",
  weaknesses: [],
  resistances: null,
  description: null,
  ...over,
});

const detailOf = (
  domains: MaterialDomainApi[] = [],
  enemies: MaterialEnemyApi[] = [],
): MaterialDetailApi => ({ ...api, domains, enemies });

describe("toMaterialDetail", () => {
  it("agrupa los dominios por tipo en orden y omite los desconocidos", () => {
    const result = toMaterialDetail(
      detailOf([
        domain({ id: 3, name: "Sombra", type: "STAGNANT_SHADOW" }),
        domain({ id: 2, name: "Cáliz B", minWorldLevel: 4, maxWorldLevel: 6 }),
        domain({ id: 1, name: "Cáliz A", maxWorldLevel: 3 }),
        domain({ id: 9, name: "Raro", type: "OTRO" }),
      ]),
    );
    expect(result?.domainGroups.map((g) => g.type)).toEqual(["CALYX_GOLDEN", "STAGNANT_SHADOW"]);
    expect(result?.domainGroups[0].domains.map((d) => d.key)).toEqual([1, 2]);
    expect(console.warn).toHaveBeenCalled();
  });

  it("devuelve null para un subtipo ajeno", () => {
    expect(toMaterialDetail({ ...detailOf(), subType: "Currency" })).toBeNull();
  });

  it("tolera respuestas viejas sin los campos nuevos", () => {
    const result = toMaterialDetail({
      ...api,
      domains: [{ id: 1, name: "Cáliz", type: "CALYX_GOLDEN", minWorldLevel: 0, maxWorldLevel: null }],
      enemies: [{ id: 5, name: "Enemigo" }],
    });
    expect(result?.domainGroups[0].domains[0]).toMatchObject({
      locations: [],
      stages: [],
      icon: null,
      enemies: [],
    });
    expect(result?.enemies[0]).toMatchObject({
      icon: null,
      rank: "NORMAL",
      weaknesses: [],
      resistances: [],
      description: [],
    });
  });
});

describe("dominios agrupados por nombre", () => {
  const a = { world: "Jarilo-VI", area: "Paso del Remanso" };
  const b = { world: "Amphoreus", area: "Soto" };
  const c = { world: "Amphoreus", area: "Castrum" };

  it("une los IDs con el mismo nombre en un solo dominio", () => {
    const result = toMaterialDetail(
      detailOf([
        domain({ id: 1014, locations: [a, b] }),
        domain({ id: 1001, locations: [a, c] }),
        domain({ id: 1011, locations: [b] }),
      ]),
    );
    const domains = result?.domainGroups[0].domains ?? [];
    expect(domains).toHaveLength(1);
    expect(domains[0]).toMatchObject({ key: 1001, ids: [1001, 1011, 1014], varies: false });
    expect(domains[0].locations).toEqual([c, b, a]);
  });

  it("marca varies y usa las dificultades del id más bajo si difieren", () => {
    const result = toMaterialDetail(
      detailOf([
        domain({ id: 20, stages: STAGES.slice(0, 2), minWorldLevel: 1 }),
        domain({ id: 10, stages: STAGES }),
      ]),
    );
    const [only] = result?.domainGroups[0].domains ?? [];
    expect(only.varies).toBe(true);
    expect(only.key).toBe(10);
    expect(only.stages).toHaveLength(4);
    expect(only.minWorldLevel).toBe(0);
  });

  it("ordena las dificultades y calcula dropsMaterial con el rango del material", () => {
    const withMax = toMaterialDetail(detailOf([domain({ id: 1, minWorldLevel: 1, maxWorldLevel: 2 })]));
    const stages = withMax?.domainGroups[0].domains[0].stages ?? [];
    expect(stages.map((s) => s.difficulty)).toEqual([1, 2, 3, 4]);
    expect(stages.map((s) => s.dropsMaterial)).toEqual([false, true, true, false]);

    const noMax = toMaterialDetail(detailOf([domain({ id: 1, minWorldLevel: 2 })]));
    expect(noMax?.domainGroups[0].domains[0].stages.map((s) => s.dropsMaterial)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it("staminaPerWave es true en cálices y false en la sombra estancada", () => {
    const result = toMaterialDetail(
      detailOf([
        domain({ id: 1 }),
        domain({ id: 2, name: "Carmesí", type: "CALYX_CRIMSON" }),
        domain({ id: 3, name: "Sombra", type: "STAGNANT_SHADOW" }),
      ]),
    );
    const flags = Object.fromEntries(
      (result?.domainGroups ?? []).map((g) => [g.type, g.domains[0].staminaPerWave]),
    );
    expect(flags).toEqual({ CALYX_GOLDEN: true, CALYX_CRIMSON: true, STAGNANT_SHADOW: false });
  });
});

describe("Universo Simulado y datos de dominio", () => {
  const world = (over: Partial<MaterialDomainApi> & { id: number }) =>
    domain({
      name: "Universo Simulado: Mundo 3",
      type: "SIMULATED_UNIVERSE",
      stages: [],
      ...over,
    });
  const domainsOf = (domains: MaterialDomainApi[]) =>
    toMaterialDetail(detailOf(domains))?.domainGroups ?? [];

  it("SIMULATED_UNIVERSE queda último tras CAVERN, sin aviso; un tipo desconocido se omite", () => {
    const groups = domainsOf([
      world({ id: 130 }),
      domain({ id: 2, name: "Caverna", type: "CAVERN" }),
      domain({ id: 3, name: "Cáliz" }),
    ]);
    expect(groups.map((g) => g.type)).toEqual(["CALYX_GOLDEN", "CAVERN", "SIMULATED_UNIVERSE"]);
    expect(console.warn).not.toHaveBeenCalled();

    const withUnknown = domainsOf([world({ id: 130 }), domain({ id: 9, type: "OTRO" })]);
    expect(withUnknown.map((g) => g.type)).toEqual(["SIMULATED_UNIVERSE"]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("icon se toma del dominio, el primer no nulo por id, y null si falta", () => {
    const single = domainsOf([world({ id: 130, icon: "https://res.cloudinary.com/w3.png" })]);
    expect(single[0].domains[0].icon).toBe("https://res.cloudinary.com/w3.png");

    const grouped = domainsOf([
      domain({ id: 30, icon: "https://x/30.png" }),
      domain({ id: 20, icon: "https://x/20.png" }),
      domain({ id: 10, icon: null }),
    ]);
    expect(grouped[0].domains[0].icon).toBe("https://x/20.png");

    expect(domainsOf([domain({ id: 1 })])[0].domains[0].icon).toBeNull();
    expect(domainsOf([domain({ id: 1, icon: null })])[0].domains[0].icon).toBeNull();
  });

  it("enemies del dominio: mapea rango y debilidades, agrupa formas y ordena por rango", () => {
    const [group] = domainsOf([
      world({
        id: 130,
        enemies: [
          enemy({ id: 5, name: "Mara (error)", weaknesses: ["Fire"] }),
          enemy({ id: 4, name: "Mara", weaknesses: ["Fire"] }),
          enemy({ id: 8, name: "Zeta" }),
          enemy({ id: 9, name: "Jefe", rank: "BOSS", weaknesses: ["Ice", "Physical"] }),
        ],
      }),
    ]);
    const enemies = group.domains[0].enemies;
    expect(enemies.map((e) => e.name)).toEqual(["Jefe", "Mara", "Zeta"]);
    expect(enemies[0]).toMatchObject({ rank: "BOSS", weaknesses: ["physical", "ice"] });
    expect(enemies[1]).toMatchObject({ id: 4, ids: [4, 5] });
  });

  it("enemies no repite ids entre dominios agrupados", () => {
    const [group] = domainsOf([
      domain({ id: 1, enemies: [enemy({ id: 7, name: "Lanza" })] }),
      domain({ id: 2, enemies: [enemy({ id: 7, name: "Lanza" }), enemy({ id: 8, name: "Arco" })] }),
    ]);
    const enemies = group.domains[0].enemies;
    expect(enemies.map((e) => e.id)).toEqual([8, 7]);
    expect(enemies.find((e) => e.id === 7)?.ids).toEqual([7]);
  });

  it("enemies ausente da lista vacía", () => {
    expect(domainsOf([domain({ id: 1 })])[0].domains[0].enemies).toEqual([]);
  });

  it("icon y enemies no cuentan para varies", () => {
    const [group] = domainsOf([
      domain({ id: 1, icon: "https://x/1.png", enemies: [enemy({ id: 1 })] }),
      domain({ id: 2, icon: null, enemies: [] }),
    ]);
    expect(group.domains[0].varies).toBe(false);
  });
});

describe("mundos del Universo Simulado", () => {
  const COMPANIA = "de la Compañía Teatral de Terrores";
  const mundo = (id: number, n: number, enemies: MaterialEnemyApi[]) =>
    domain({
      id,
      name: `Universo Simulado: Mundo ${n}`,
      type: "SIMULATED_UNIVERSE",
      stages: [],
      enemies,
    });
  const result = () =>
    toMaterialDetail(
      detailOf(
        [
          mundo(130, 9, [
            enemy({ id: 3003010, name: `Achicharrado ${COMPANIA}` }),
            enemy({ id: 3003022, name: `Gorila Dulce ${COMPANIA} (error)` }),
            enemy({ id: 8003010, name: "Hielo del Espacio Exterior" }),
          ]),
          mundo(120, 3, [enemy({ id: 3003012, name: `Achicharrado ${COMPANIA} (error)` })]),
          domain({ id: 1, enemies: [enemy({ id: 3003010, name: `Achicharrado ${COMPANIA}` })] }),
        ],
        [
          enemy({ id: 3003010, name: `Achicharrado ${COMPANIA}` }),
          enemy({ id: 3003012, name: `Achicharrado ${COMPANIA} (error)` }),
          enemy({ id: 3003020, name: `Gorila Dulce ${COMPANIA}` }),
          enemy({ id: 3001010, name: `Crupier ${COMPANIA}` }),
        ],
      ),
    );

  it("marca en cada enemigo los mundos donde aparece, sin repetir y ascendentes", () => {
    const byName = Object.fromEntries((result()?.enemies ?? []).map((e) => [e.name.split(" ")[0], e]));
    expect(byName.Achicharrado.worlds).toEqual([3, 9]);
    expect(byName.Gorila.worlds).toEqual([9]);
    expect(byName.Crupier.worlds).toEqual([]);
  });

  it("no agrega al ítem los enemigos que solo están en el mundo", () => {
    const enemies = result()?.enemies ?? [];
    expect(enemies).toHaveLength(3);
    expect(enemies.some((e) => e.name.startsWith("Hielo"))).toBe(false);
  });

  it("calcula world y droppingEnemies de cada mundo, y deja null/0 en otros tipos", () => {
    const groups = result()?.domainGroups ?? [];
    const worlds = groups.find((g) => g.type === "SIMULATED_UNIVERSE")?.domains ?? [];
    expect(worlds.map((d) => [d.world, d.droppingEnemies])).toEqual([
      [3, 1],
      [9, 2],
    ]);
    const calyx = groups.find((g) => g.type === "CALYX_GOLDEN")?.domains[0];
    expect(calyx).toMatchObject({ world: null, droppingEnemies: 0 });
  });

  it("world es null si el nombre no trae número", () => {
    const [group] = toMaterialDetail(
      detailOf([domain({ id: 5, name: "Universo Simulado: Raro", type: "SIMULATED_UNIVERSE", stages: [] })]),
    )?.domainGroups ?? [];
    expect(group.domains[0].world).toBeNull();
  });
});

describe("enemigos", () => {
  const one = (e: MaterialEnemyApi) => toMaterialDetail(detailOf([], [e]))?.enemies[0];

  it("mapea el rango y usa NORMAL si es desconocido", () => {
    expect(one(enemy({ id: 1, rank: "BIG_BOSS" }))?.rank).toBe("BIG_BOSS");
    expect(one(enemy({ id: 1, rank: "RARO" }))?.rank).toBe("NORMAL");
    expect(console.warn).toHaveBeenCalled();
  });

  it("mapea debilidades y resistencias, descarta las desconocidas y ordena", () => {
    const result = one(
      enemy({
        id: 1,
        weaknesses: ["Thunder", "Nada", "Physical"],
        resistances: { Wind: 0.2, Fire: 0.4, Raro: 1 },
      }),
    );
    expect(result?.weaknesses).toEqual(["physical", "thunder"]);
    expect(result?.resistances).toEqual([
      { element: "fire", value: 0.4 },
      { element: "wind", value: 0.2 },
    ]);
  });

  it("resistencias null dan lista vacía", () => {
    expect(one(enemy({ id: 1, resistances: null }))?.resistances).toEqual([]);
  });

  it("limpia las etiquetas de la descripción y parte los párrafos", () => {
    const result = one(
      enemy({
        id: 1,
        description: "Un <color=#f29e38ff>jefe</color> de <unbreak>1000</unbreak> pts.\nSegundo párrafo.",
      }),
    );
    expect(result?.description).toEqual(["Un jefe de 1000 pts.", "Segundo párrafo."]);
  });

  it("ordena por rango y luego por nombre", () => {
    const result = toMaterialDetail(
      detailOf(
        [],
        [
          enemy({ id: 1, name: "Zeta" }),
          enemy({ id: 2, name: "Beta", rank: "ELITE" }),
          enemy({ id: 3, name: "Alfa" }),
          enemy({ id: 4, name: "Jefe", rank: "BOSS" }),
          enemy({ id: 5, name: "Gran", rank: "BIG_BOSS" }),
        ],
      ),
    );
    expect(result?.enemies.map((e) => e.id)).toEqual([5, 4, 2, 3, 1]);
  });

  it("une los enemigos idénticos: ids ordenados, id más bajo, icono y descripción del que los tenga", () => {
    const result = toMaterialDetail(
      detailOf(
        [],
        [
          enemy({ id: 9, name: "Lanza", weaknesses: ["Ice", "Fire"], icon: "https://x/9.png" }),
          enemy({ id: 3, name: "Lanza", weaknesses: ["Fire", "Ice"], description: "Texto." }),
        ],
      ),
    );
    expect(result?.enemies).toHaveLength(1);
    expect(result?.enemies[0]).toMatchObject({
      id: 3,
      ids: [3, 9],
      icon: "https://x/9.png",
      description: ["Texto."],
    });
  });

  it("une las formas del mismo enemigo aunque difieran en debilidades o resistencias", () => {
    const result = toMaterialDetail(
      detailOf(
        [],
        [
          enemy({ id: 1, name: "Lanza", weaknesses: ["Fire"] }),
          enemy({ id: 2, name: "Lanza (error)", weaknesses: ["Fire", "Ice"] }),
          enemy({ id: 3, name: "Lanza: Final", weaknesses: ["Fire"], resistances: { Ice: 0.2 } }),
        ],
      ),
    );
    expect(result?.enemies).toHaveLength(1);
    expect(result?.enemies[0]).toMatchObject({
      name: "Lanza",
      ids: [1, 2, 3],
      weaknesses: ["fire"],
      weaknessesVary: true,
      resistances: [{ element: "ice", value: 0.2 }],
      resistancesVary: false,
    });
    expect(result?.enemies[0].formSets).toHaveLength(2);
  });

  it("deja separadas las variantes con distinto icono y las ordena de forma estable", () => {
    const result = toMaterialDetail(
      detailOf(
        [],
        [
          enemy({ id: 7, name: "Lanza", icon: "https://x/b.png" }),
          enemy({ id: 4, name: "Lanza (error)", icon: "https://x/a.png" }),
        ],
      ),
    );
    expect(result?.enemies.map((e) => e.id)).toEqual([4, 7]);
  });
});

describe("parseFilters / filtersToSearch (materiales)", () => {
  it("sin parámetros devuelve los filtros por defecto y no escribe nada", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
  });

  it("ida y vuelta con todos los filtros", () => {
    const filters: MaterialFilters = {
      query: "esencia de hielo",
      group: "WeeklyMonsterDrop",
      rarity: 4,
      simulatedUniverse: true,
    };
    expect(parseFilters(toParams(filtersToSearch(filters)))).toEqual(filters);
  });

  it("el filtro de Universo Simulado solo se escribe si está activo", () => {
    expect(filtersToSearch({ ...DEFAULT_FILTERS, simulatedUniverse: true })).toBe(
      "?universo=simulado",
    );
    expect(parseFilters({ universo: "simulado" }).simulatedUniverse).toBe(true);
    expect(parseFilters({ universo: "otro" }).simulatedUniverse).toBe(false);
  });

  it("ignora valores inválidos", () => {
    expect(parseFilters({ grupo: "nada", rareza: "9" })).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ rareza: "abc" }).rarity).toBeNull();
  });
});

describe("worldLevelLabel", () => {
  it("cubre los cuatro casos", () => {
    expect(worldLevelLabel(0, null)).toBe("Todos los niveles");
    expect(worldLevelLabel(3, null)).toBe("Desde Equilibrio 3");
    expect(worldLevelLabel(4, 4)).toBe("Equilibrio 4");
    expect(worldLevelLabel(1, 5)).toBe("Equilibrio 1–5");
  });
});

describe("toRoman", () => {
  it("convierte de 1 a 10 y deja el resto igual", () => {
    expect([1, 4, 6, 9, 10].map(toRoman)).toEqual(["I", "IV", "VI", "IX", "X"]);
    expect(toRoman(0)).toBe("0");
    expect(toRoman(11)).toBe("11");
  });
});

describe("defaultStageIndex / availabilityLabel", () => {
  const stages = (drops: boolean[]): DomainStage[] =>
    drops.map((dropsMaterial, i) => ({
      difficulty: i + 1,
      worldLevel: i,
      enemyLevel: 10 * (i + 1),
      staminaCost: 10,
      dropsMaterial,
    }));

  it("defaultStageIndex devuelve la primera donde cae o 0", () => {
    expect(defaultStageIndex(stages([false, false, true, true]))).toBe(2);
    expect(defaultStageIndex(stages([false, false]))).toBe(0);
    expect(defaultStageIndex([])).toBe(0);
  });

  it("availabilityLabel describe el tramo de dificultades", () => {
    expect(availabilityLabel(stages([false, false, true, true]))).toBe(
      "Disponible desde la dificultad III",
    );
    expect(availabilityLabel(stages([true, true, true, false]))).toBe(
      "Disponible hasta la dificultad III",
    );
    expect(availabilityLabel(stages([false, true, true, true, false]))).toBe(
      "Disponible en las dificultades II–IV",
    );
    expect(availabilityLabel(stages([false, false, true, false]))).toBe(
      "Disponible solo en la dificultad III",
    );
  });

  it("availabilityLabel devuelve null si cae en todas o en ninguna", () => {
    expect(availabilityLabel(stages([true, true, true]))).toBeNull();
    expect(availabilityLabel(stages([false, false]))).toBeNull();
    expect(availabilityLabel([])).toBeNull();
  });
});

describe("personajes que usan el material", () => {
  it("adapta, reemplaza {NICKNAME}, ordena por rareza y nombre y omite inválidos", () => {
    const detail = toMaterialDetail({
      ...detailOf([]),
      characters: [
        {
          id: 1001,
          name: "Siete de Marzo",
          rarity: 4,
          path: "Knight",
          element: "Ice",
          icon: "https://x/1001.png",
        },
        {
          id: 8001,
          name: "{NICKNAME}",
          rarity: 5,
          path: "Warrior",
          element: "Physical",
          icon: "https://x/8001.png",
          alt_icon: "https://x/8002.png",
        },
        {
          id: 1102,
          name: "Seele",
          rarity: 5,
          path: "Rogue",
          element: "Quantum",
          icon: "https://x/1102.png",
        },
        {
          id: 9999,
          name: "Desconocido",
          rarity: 5,
          path: "Desconocida",
          element: "Quantum",
          icon: null,
        },
      ],
    });

    expect(detail?.characters).toEqual([
      {
        id: 1102,
        name: "Seele",
        rarity: 5,
        path: "hunt",
        element: "quantum",
        icon: "https://x/1102.png",
        altIcon: null,
      },
      {
        id: 8001,
        name: "Trazacaminos",
        rarity: 5,
        path: "destruction",
        element: "physical",
        icon: "https://x/8001.png",
        altIcon: "https://x/8002.png",
      },
      {
        id: 1001,
        name: "Siete de Marzo",
        rarity: 4,
        path: "preservation",
        element: "ice",
        icon: "https://x/1001.png",
        altIcon: null,
      },
    ]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("si characters no viene en la respuesta, devuelve lista vacía", () => {
    const detail = toMaterialDetail(detailOf([]));
    expect(detail?.characters).toEqual([]);
  });
});
