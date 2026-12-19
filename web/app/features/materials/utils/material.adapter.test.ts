import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  MaterialApi,
  MaterialDetailApi,
  MaterialFilters,
} from "../interfaces/material.interface";
import {
  DEFAULT_FILTERS,
  filtersToSearch,
  parseFilters,
  toMaterial,
  toMaterialDetail,
} from "./material.adapter";
import { worldLevelLabel } from "./material.utils";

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

describe("toMaterialDetail", () => {
  const detail: MaterialDetailApi = {
    ...api,
    domains: [
      { id: 3, name: "Sombra", type: "STAGNANT_SHADOW", location: null, minWorldLevel: 0, maxWorldLevel: null },
      { id: 2, name: "Cáliz B", type: "CALYX_GOLDEN", location: "Jarilo-VI", minWorldLevel: 4, maxWorldLevel: 6 },
      { id: 1, name: "Cáliz A", type: "CALYX_GOLDEN", location: null, minWorldLevel: 0, maxWorldLevel: 3 },
      { id: 9, name: "Raro", type: "OTRO", location: null, minWorldLevel: 0, maxWorldLevel: null },
    ],
    enemies: [{ id: 5, name: "Enemigo" }],
  };

  it("agrupa los dominios por tipo en orden y omite los desconocidos", () => {
    const result = toMaterialDetail(detail);
    expect(result?.domainGroups.map((g) => g.type)).toEqual(["CALYX_GOLDEN", "STAGNANT_SHADOW"]);
    expect(result?.domainGroups[0].domains.map((d) => d.id)).toEqual([1, 2]);
    expect(result?.enemies).toEqual([{ id: 5, name: "Enemigo" }]);
  });

  it("devuelve null para un subtipo ajeno", () => {
    expect(toMaterialDetail({ ...detail, subType: "Currency" })).toBeNull();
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
    };
    expect(parseFilters(toParams(filtersToSearch(filters)))).toEqual(filters);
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
