import { describe, expect, it } from "vitest";
import type { PickerCharacter } from "../interfaces/character-editor.interface";
import { DEFAULT_PICKER_FILTERS, matchesPicker, parsePickerFilters, pickerFiltersToSearch, pickerTarget } from "./picker.filters";

const list: PickerCharacter[] = [
  { id: 1102, name: "Seele", rarity: 5, element: "quantum", path: "hunt", icon: null },
  { id: 1101, name: "Bronya", rarity: 5, element: "wind", path: "harmony", icon: null },
  { id: 1001, name: "Hook", rarity: 4, element: "fire", path: "destruction", icon: null },
];

describe("filtros del selector (R36)", () => {
  it("se leen de la URL ignorando valores inválidos", () => {
    expect(parsePickerFilters({ via: "hunt", elemento: "quantum", rareza: "5", q: " see " })).toEqual({ query: "see", path: "hunt", element: "quantum", rarity: 5 });
    expect(parsePickerFilters({ via: "x", elemento: "y", rareza: "9" })).toEqual(DEFAULT_PICKER_FILTERS);
    expect(parsePickerFilters({ via: ["hunt", "harmony"] }).path).toBe("hunt");
  });

  it("se escriben en la URL solo si difieren del valor por defecto", () => {
    expect(pickerFiltersToSearch(DEFAULT_PICKER_FILTERS)).toBe("");
    expect(pickerFiltersToSearch({ query: "see", path: "hunt", element: null, rarity: 5 })).toBe("?q=see&via=hunt&rareza=5");
  });

  it("filtran por vía, elemento, rareza y nombre sin acentos, y cada faceta puede omitirse para contarla", () => {
    const f = { ...DEFAULT_PICKER_FILTERS };
    expect(list.filter((c) => matchesPicker(c, { ...f, rarity: 5 })).map((c) => c.id)).toEqual([1102, 1101]);
    expect(list.filter((c) => matchesPicker(c, { ...f, path: "hunt", rarity: 4 })).map((c) => c.id)).toEqual([]);
    expect(list.filter((c) => matchesPicker(c, { ...f, path: "hunt", rarity: 4 }, "rarity")).map((c) => c.id)).toEqual([1102]);
    expect(list.filter((c) => matchesPicker(c, { ...f, element: "wind" })).map((c) => c.id)).toEqual([1101]);
  });
});

describe("qué hace elegir un personaje (R27)", () => {
  it("uno ya guardado abre su edición en lugar de repetirse; uno nuevo lo agrega", () => {
    expect(pickerTarget(1102, new Set([1102]))).toEqual({ owned: true, href: "/mis-personajes/1102/editar" });
    expect(pickerTarget(1001, new Set([1102]))).toEqual({ owned: false, href: "/mis-personajes/1001/editar" });
  });
});
