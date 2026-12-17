import { describe, expect, it } from "vitest";
import { facetCounts, normalize } from "./facets";

interface Item {
  path: "a" | "b";
  rarity: 4 | 5;
  tags: string[];
}
interface Filters {
  path: "a" | "b" | null;
  rarity: 4 | 5 | null;
}
type Facet = "path" | "rarity";

const items: Item[] = [
  { path: "a", rarity: 5, tags: ["x", "y"] },
  { path: "a", rarity: 4, tags: ["x"] },
  { path: "b", rarity: 5, tags: [] },
  { path: "b", rarity: 5, tags: ["y"] },
];

const matches = (i: Item, f: Filters, skip?: Facet) =>
  (skip === "path" || !f.path || i.path === f.path) &&
  (skip === "rarity" || !f.rarity || i.rarity === f.rarity);

describe("facetCounts", () => {
  it("cuenta con clave simple y 'all' sin filtros", () => {
    const count = facetCounts(items, { path: null, rarity: null }, matches, "path", (i) => i.path);
    expect(count("a")).toBe(2);
    expect(count("b")).toBe(2);
    expect(count("all")).toBe(4);
  });

  it("ignora el filtro de su propia faceta pero aplica los demás", () => {
    const filters: Filters = { path: "b", rarity: 5 };
    const byPath = facetCounts(items, filters, matches, "path", (i) => i.path);
    expect(byPath("a")).toBe(1);
    expect(byPath("b")).toBe(2);
    expect(byPath("all")).toBe(3);
    const byRarity = facetCounts(items, filters, matches, "rarity", (i) => i.rarity);
    expect(byRarity(4)).toBe(0);
    expect(byRarity(5)).toBe(2);
  });

  it("acepta claves multivalor y cuenta el total una sola vez por ítem", () => {
    const count = facetCounts(
      items,
      { path: null, rarity: null },
      matches,
      "path",
      (i) => i.tags,
    );
    expect(count("x")).toBe(2);
    expect(count("y")).toBe(2);
    expect(count("z")).toBe(0);
    expect(count("all")).toBe(4);
  });
});

describe("normalize", () => {
  it("quita acentos y pasa a minúsculas", () => {
    expect(normalize("Cuántico")).toBe("cuantico");
  });
});
