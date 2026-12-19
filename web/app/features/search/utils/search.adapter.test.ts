import { describe, expect, it, vi } from "vitest";
import { MATERIAL_GROUPS } from "../../../core/utils/material.meta";
import type { SearchIndexItemApi } from "../interfaces/search.interface";
import { toSearchEntry, toSearchIndex } from "./search.adapter";

const character: SearchIndexItemApi = {
  type: "character",
  id: 1102,
  name: "Seele",
  rarity: 5,
  icon: "icon/character/1102.png",
  path: "Rogue",
  element: "Quantum",
};

const lightCone: SearchIndexItemApi = {
  type: "lightCone",
  id: 23001,
  name: "En la noche",
  rarity: 5,
  icon: "icon/light_cone/23001.png",
  path: "Rogue",
};

const material: SearchIndexItemApi = {
  type: "material",
  id: 110001,
  name: "Núcleo de Bestia",
  rarity: 3,
  icon: "https://cdn.test/items/110001.png",
  subType: "CommonMonsterDrop",
};

describe("toSearchEntry", () => {
  it("mapea un personaje: vía, elemento, rareza, href e ícono", () => {
    expect(toSearchEntry(character)).toEqual({
      kind: "character",
      id: 1102,
      name: "Seele",
      rarity: 5,
      path: "hunt",
      element: "quantum",
      icon: "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/1102.png",
      href: "/characters/1102",
      normalized: "seele",
      keywords: "cuantico caceria",
    });
  });

  it("mapea un cono: sin elemento y con href a la lista filtrada", () => {
    const entry = toSearchEntry(lightCone);
    expect(entry?.kind).toBe("lightCone");
    expect(entry).toMatchObject({ path: "hunt" });
    expect(entry).not.toHaveProperty("element");
    expect(entry?.href).toBe("/light-cones?q=En+la+noche&cono=23001");
    expect(entry?.normalized).toBe("en la noche");
    expect(entry?.keywords).toBe("caceria");
  });

  it("codifica los caracteres especiales del nombre en el href", () => {
    const entry = toSearchEntry({ ...lightCone, name: "Vía & Láctea" });
    const url = new URL(entry!.href, "http://x");
    expect(url.searchParams.get("q")).toBe("Vía & Láctea");
    expect(url.searchParams.get("cono")).toBe("23001");
  });

  it("precomputa el nombre normalizado sin acentos", () => {
    expect(toSearchEntry({ ...lightCone, name: "Vía Láctea" })?.normalized).toBe("via lactea");
  });

  it("precomputa keywords con elemento y vía sin acentos; los conos solo llevan la vía", () => {
    expect(toSearchEntry(character)?.keywords).toBe("cuantico caceria");
    expect(toSearchEntry({ ...character, element: "Fire", path: "Knight" })?.keywords).toBe(
      "fuego preservacion",
    );
    expect(toSearchEntry({ ...lightCone, path: "Warlock" })?.keywords).toBe("nihilidad");
  });

  it("sustituye el marcador del Trazacaminos", () => {
    const entry = toSearchEntry({
      ...character,
      id: 8001,
      name: "{NICKNAME}",
      rarity: 4,
      path: "Warrior",
      element: "Physical",
    });
    expect(entry?.name).toBe("Trazacaminos");
    expect(entry?.normalized).toBe("trazacaminos");
    expect(entry).toMatchObject({ path: "destruction", element: "physical" });
  });

  it("deja el ícono vacío si la API no trae uno", () => {
    expect(toSearchEntry({ ...character, icon: "" })?.icon).toBe("");
  });

  it("usa tal cual un ícono que ya es URL absoluta", () => {
    const url = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/1001.png";
    expect(toSearchEntry({ ...character, icon: url })?.icon).toBe(url);
    expect(toSearchEntry({ ...character, icon: "http://x.test/a.png" })?.icon).toBe(
      "http://x.test/a.png",
    );
  });

  it("antepone la base a un ícono relativo", () => {
    expect(toSearchEntry({ ...character, icon: "icon/character/1001.png" })?.icon).toBe(
      "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/1001.png",
    );
  });

  it("descarta entradas con vía, elemento o rareza desconocidos", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(toSearchEntry({ ...character, path: "Nada" })).toBeNull();
    expect(toSearchEntry({ ...character, element: "Nada" })).toBeNull();
    expect(toSearchEntry({ ...character, element: undefined })).toBeNull();
    expect(toSearchEntry({ ...character, rarity: 3 })).toBeNull();
    expect(toSearchEntry({ ...lightCone, rarity: 2 })).toBeNull();
    expect(toSearchEntry({ ...lightCone, rarity: 3 })).not.toBeNull();
    expect(warn).toHaveBeenCalledTimes(5);
    warn.mockRestore();
  });

  describe("materiales", () => {
    it("mapea un material: grupo, rareza, href, ícono y la categoría como keywords", () => {
      expect(toSearchEntry(material)).toEqual({
        kind: "material",
        id: 110001,
        name: "Núcleo de Bestia",
        rarity: 3,
        group: "CommonMonsterDrop",
        icon: "https://cdn.test/items/110001.png",
        href: "/materials/110001",
        normalized: "nucleo de bestia",
        keywords: "drop de enemigos",
      });
    });

    it("no lleva vía ni elemento y deja el ícono vacío si la API no trae uno", () => {
      const entry = toSearchEntry({ ...material, icon: "" });
      expect(entry?.icon).toBe("");
      expect(entry).not.toHaveProperty("path");
      expect(entry).not.toHaveProperty("element");
    });

    it("acepta todos los grupos de progresión", () => {
      for (const group of MATERIAL_GROUPS) {
        expect(toSearchEntry({ ...material, subType: group })).toMatchObject({ group });
      }
    });

    it("descarta un subtipo fuera de progresión, ausente o nulo", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(toSearchEntry({ ...material, subType: "Virtual" })).toBeNull();
      expect(toSearchEntry({ ...material, subType: undefined })).toBeNull();
      expect(
        toSearchEntry({ ...material, subType: null as unknown as undefined }),
      ).toBeNull();
      expect(warn).toHaveBeenCalledTimes(3);
      warn.mockRestore();
    });

    it("descarta rarezas fuera de 1 a 5 o no enteras", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(toSearchEntry({ ...material, rarity: 0 })).toBeNull();
      expect(toSearchEntry({ ...material, rarity: 6 })).toBeNull();
      expect(toSearchEntry({ ...material, rarity: 2.5 })).toBeNull();
      expect(toSearchEntry({ ...material, rarity: 1 })).not.toBeNull();
      expect(toSearchEntry({ ...material, rarity: 5 })).not.toBeNull();
      expect(warn).toHaveBeenCalledTimes(3);
      warn.mockRestore();
    });
  });

  it("descarta tipos desconocidos", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      toSearchEntry({ ...character, type: "relic" as SearchIndexItemApi["type"] }),
    ).toBeNull();
    warn.mockRestore();
  });
});

describe("toSearchIndex", () => {
  it("filtra las entradas inválidas y conserva el orden", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const index = toSearchIndex({
      generatedAt: "2026-01-01T00:00:00.000Z",
      items: [character, { ...character, id: 1, path: "Nada" }, lightCone],
    });
    expect(index.map((e) => e.id)).toEqual([1102, 23001]);
    warn.mockRestore();
  });

  const index = (items: SearchIndexItemApi[]) =>
    toSearchIndex({ generatedAt: "2026-01-01T00:00:00.000Z", items });

  it("conserva todas las entradas válidas en orden, incluso con mismo nombre, vía y elemento", () => {
    const trailblazer = (id: number): SearchIndexItemApi => ({
      ...character,
      id,
      name: "{NICKNAME}",
      path: "Elation",
      element: "Thunder",
    });
    const result = index([
      trailblazer(8009),
      lightCone,
      trailblazer(8010),
      { ...lightCone, id: 23002 },
    ]);
    expect(result.map((e) => e.id)).toEqual([8009, 23001, 8010, 23002]);
  });

  it("descarta las entradas inválidas y no altera el resto", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = index([
      { ...character, id: 1, element: "Nada" },
      character,
      { ...lightCone, id: 2, rarity: 2 },
      lightCone,
    ]);
    expect(result.map((e) => e.id)).toEqual([1102, 23001]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
