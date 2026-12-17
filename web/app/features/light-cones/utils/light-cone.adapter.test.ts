import { describe, expect, it } from "vitest";
import type { LightConeFilters } from "../interfaces/light-cone.interface";
import { DEFAULT_FILTERS, filtersToSearch, parseFilters } from "./light-cone.adapter";

const toParams = (search: string) =>
  Object.fromEntries(new URLSearchParams(search)) as Record<string, string>;

describe("parseFilters / filtersToSearch (conos de luz)", () => {
  it("sin parámetros devuelve los filtros por defecto y no escribe nada", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
  });

  it("ida y vuelta con todos los filtros", () => {
    const filters: LightConeFilters = {
      query: "daño crit",
      path: "hunt",
      rarity: 5,
      bonus: "crit_dmg",
      sort: "name",
    };
    const search = filtersToSearch(filters);
    expect(parseFilters(toParams(search))).toEqual(filters);
  });

  it("lee ?via=hunt&rareza=5", () => {
    expect(parseFilters({ via: "hunt", rareza: "5" })).toEqual({
      ...DEFAULT_FILTERS,
      path: "hunt",
      rarity: 5,
    });
  });

  it("ignora valores inválidos", () => {
    expect(
      parseFilters({ via: "nada", rareza: "2", bonificacion: "x", orden: "z" }),
    ).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ rareza: "abc" }).rarity).toBeNull();
  });

  it("toma el primer valor si el parámetro se repite", () => {
    expect(parseFilters({ via: ["harmony", "hunt"] }).path).toBe("harmony");
  });
});
