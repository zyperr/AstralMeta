import { describe, expect, it } from "vitest";
import { buildSearchIndex } from "../../../core/utils/catalog-filters";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import {
  DEFAULT_FILTERS,
  filterCharacters,
  filtersToSearch,
  parseFilters,
} from "./content-status.filters";

const character = (id: number, name: string, hasBuild: boolean, hasSummary: boolean): PanelCharacter => ({
  id,
  name,
  icon: "",
  element: "ice",
  elementLabel: "Hielo",
  path: "hunt",
  pathLabel: "Cacería",
  hasBuild,
  hasSummary,
});

const characters = [
  character(3, "Céridra", true, false),
  character(2, "Robin", false, true),
  character(1, "Perla", false, false),
];
const index = buildSearchIndex(characters, (item) => item.name);
const ids = (query: string, pending: "todos" | "sin-build" | "sin-resumen") =>
  filterCharacters(characters, { query, pending }, index).map((item) => item.id);

describe("parseFilters", () => {
  it("sin parámetros usa los valores por defecto", () => {
    expect(parseFilters({})).toEqual({ query: "", pending: "todos" });
    expect(DEFAULT_FILTERS).toEqual({ query: "", pending: "todos" });
  });

  it("lee la búsqueda y el filtro, con el primer valor si se repiten", () => {
    expect(parseFilters({ q: ["rob", "per"], filtro: "sin-build" })).toEqual({
      query: "rob",
      pending: "sin-build",
    });
    expect(parseFilters({ filtro: ["sin-resumen", "sin-build"] }).pending).toBe("sin-resumen");
  });

  it.each(["build", "", "SIN-BUILD"])("ignora el filtro inválido %j", (filtro) => {
    expect(parseFilters({ filtro }).pending).toBe("todos");
  });
});

describe("filtersToSearch", () => {
  it("por defecto deja la URL limpia, también con la búsqueda en blanco", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
    expect(filtersToSearch({ query: "  ", pending: "todos" })).toBe("");
  });

  it("escribe solo lo que difiere y es el inverso de parseFilters", () => {
    expect(filtersToSearch({ query: "", pending: "sin-resumen" })).toBe("?filtro=sin-resumen");
    expect(filtersToSearch({ query: "dan h", pending: "sin-build" })).toBe(
      "?q=dan+h&filtro=sin-build",
    );
  });
});

describe("filterCharacters", () => {
  it("conserva el orden recibido", () => {
    expect(ids("", "todos")).toEqual([3, 2, 1]);
  });

  it("filtra los que no tienen build o resumen", () => {
    expect(ids("", "sin-build")).toEqual([2, 1]);
    expect(ids("", "sin-resumen")).toEqual([3, 1]);
  });

  it("busca sin distinguir acentos ni mayúsculas, junto con el filtro", () => {
    expect(ids("CERI", "todos")).toEqual([3]);
    expect(ids("per", "sin-build")).toEqual([1]);
    expect(ids("ceri", "sin-build")).toEqual([]);
  });
});
