import { describe, expect, it } from "vitest";
import {
  buildSearchIndex,
  hasActiveFilters,
  matchesQuery,
  resetFilters,
} from "./catalog-filters";

interface Filters {
  query: string;
  path: string | null;
  sort: "rarity" | "name";
}

const DEFAULTS: Filters = { query: "", path: null, sort: "rarity" };

const toSearch = (f: Filters) => {
  const params = new URLSearchParams();
  if (f.query) params.set("q", f.query);
  if (f.path) params.set("via", f.path);
  if (f.sort !== DEFAULTS.sort) params.set("orden", f.sort);
  const s = params.toString();
  return s ? `?${s}` : "";
};

describe("buildSearchIndex", () => {
  it("asocia cada ítem a su texto normalizado", () => {
    const a = { name: "Cuántico" };
    const b = { name: "Hielo" };
    const index = buildSearchIndex([a, b], (i) => i.name);
    expect(index.get(a)).toBe("cuantico");
    expect(index.get(b)).toBe("hielo");
  });
});

describe("matchesQuery", () => {
  it("ignora acentos, mayúsculas y espacios alrededor", () => {
    expect(matchesQuery("cuantico imaginario", "  CUÁNTICO ")).toBe(true);
  });

  it("no coincide si el texto no contiene la búsqueda", () => {
    expect(matchesQuery("hielo", "fuego")).toBe(false);
  });

  it("acepta todo con una búsqueda vacía o solo de espacios", () => {
    expect(matchesQuery("hielo", "")).toBe(true);
    expect(matchesQuery("hielo", "   ")).toBe(true);
    expect(matchesQuery(undefined, "")).toBe(true);
  });

  it("rechaza un texto indefinido si hay búsqueda", () => {
    expect(matchesQuery(undefined, "fuego")).toBe(false);
  });
});

describe("resetFilters", () => {
  const filters: Filters = { query: "abc", path: "x", sort: "name" };

  it("vuelve a los valores por defecto si no se conserva nada", () => {
    expect(resetFilters(filters, DEFAULTS, [])).toEqual(DEFAULTS);
  });

  it("conserva los campos indicados", () => {
    expect(resetFilters(filters, DEFAULTS, ["sort"])).toEqual({
      query: "",
      path: null,
      sort: "name",
    });
  });

  it("no modifica los objetos de entrada", () => {
    resetFilters(filters, DEFAULTS, ["sort"]);
    expect(DEFAULTS).toEqual({ query: "", path: null, sort: "rarity" });
    expect(filters.query).toBe("abc");
  });
});

describe("hasActiveFilters", () => {
  it("es false con los filtros por defecto", () => {
    expect(hasActiveFilters(DEFAULTS, DEFAULTS, ["sort"], toSearch)).toBe(false);
  });

  it("ignora los campos conservados al comprobar", () => {
    const sorted: Filters = { ...DEFAULTS, sort: "name" };
    expect(hasActiveFilters(sorted, DEFAULTS, ["sort"], toSearch)).toBe(false);
    expect(hasActiveFilters(sorted, DEFAULTS, [], toSearch)).toBe(true);
  });

  it("es true si algún otro filtro está activo", () => {
    expect(hasActiveFilters({ ...DEFAULTS, path: "x" }, DEFAULTS, ["sort"], toSearch)).toBe(true);
    expect(hasActiveFilters({ ...DEFAULTS, query: "a" }, DEFAULTS, ["sort"], toSearch)).toBe(true);
  });
});
