import { afterEach, describe, expect, it, vi } from "vitest";
import type { TierEntryApi, TierModeListApi } from "../interfaces/tier-list.interface";
import { DEFAULT_FILTERS, filtersToSearch, parseFilters, toTierModes } from "./tier-list.adapter";

function entry(
  tier: string,
  position: number,
  id: number,
  extra: Partial<TierEntryApi["character"]> = {},
): TierEntryApi {
  return {
    tier,
    position,
    character: {
      id,
      name: `Personaje ${id}`,
      rarity: 5,
      element: "Fire",
      path: "Warrior",
      icon: `icon-${id}.png`,
      preview: `preview-${id}.png`,
      ...extra,
    },
  };
}

function list(extra: Partial<TierModeListApi> = {}): TierModeListApi {
  return { mode: "MOC", patch: "3.8", updatedAt: "2026-12-22T10:00:00.000Z", entries: [], ...extra };
}

afterEach(() => vi.restoreAllMocks());

describe("toTierModes", () => {
  it("agrupa en cinco filas de SS a C respetando el orden recibido", () => {
    const [moc] = toTierModes([
      list({ entries: [entry("SS", 1, 1), entry("SS", 2, 2), entry("A", 1, 3), entry("C", 1, 4)] }),
    ]);
    expect(moc.rows.map((r) => r.tier)).toEqual(["SS", "S", "A", "B", "C"]);
    expect(moc.rows[0].characters.map((c) => c.id)).toEqual([1, 2]);
    expect(moc.rows[1].characters).toEqual([]);
    expect(moc.rows[2].characters.map((c) => c.id)).toEqual([3]);
    expect(moc.rows[4].characters.map((c) => c.id)).toEqual([4]);
  });

  it("devuelve siempre los tres modos en orden; el que falta queda vacío", () => {
    const modes = toTierModes([list({ mode: "APOCALYPTIC_SHADOW", entries: [entry("S", 1, 7)] })]);
    expect(modes.map((m) => m.id)).toEqual(["moc", "pure-fiction", "apocalyptic-shadow"]);
    expect(modes[0].rows.every((r) => r.characters.length === 0)).toBe(true);
    expect(modes[0].patch).toBeNull();
    expect(modes[0].updatedLabel).toBeNull();
    expect(modes[2].rows[1].characters).toHaveLength(1);
  });

  it("formatea la fecha en español y en UTC", () => {
    const [moc] = toTierModes([list({ updatedAt: "2026-12-22T23:30:00.000Z" })]);
    expect(moc.patch).toBe("3.8");
    expect(moc.updatedLabel).toBe("22 de diciembre de 2026");
  });

  it("omite con aviso las entradas con elemento, vía, rareza o tier desconocidos", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const [moc] = toTierModes([
      list({
        entries: [
          entry("S", 1, 1, { element: "Dark" }),
          entry("S", 2, 2, { path: "Nada" }),
          entry("S", 3, 3, { rarity: 3 }),
          entry("Z", 1, 4),
          entry("S", 4, 5),
        ],
      }),
    ]);
    expect(moc.rows[1].characters.map((c) => c.id)).toEqual([5]);
    expect(warn).toHaveBeenCalledTimes(4);
  });

  it("traduce elemento y vía al modelo de pantalla", () => {
    const [moc] = toTierModes([list({ entries: [entry("A", 1, 1, { element: "Quantum", path: "Rogue" })] })]);
    expect(moc.rows[2].characters[0]).toMatchObject({ element: "quantum", path: "hunt", rarity: 5 });
  });

  it("renombra al Trazacaminos", () => {
    const [moc] = toTierModes([list({ entries: [entry("B", 1, 8001, { name: "{NICKNAME}" })] })]);
    expect(moc.rows[3].characters[0].name).toBe("Trazacaminos");
  });
});

describe("filtros de la URL", () => {
  it("el valor por defecto no escribe nada", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
  });

  it("ida y vuelta con todos los filtros", () => {
    const filters = { mode: "pure-fiction", element: "ice", path: "harmony" } as const;
    const search = filtersToSearch(filters);
    expect(search).toBe("?modo=pure-fiction&elemento=ice&via=harmony");
    expect(parseFilters(Object.fromEntries(new URLSearchParams(search)))).toEqual(filters);
  });

  it("ignora valores inválidos", () => {
    expect(parseFilters({ modo: "otro", elemento: "x", via: "y" })).toEqual(DEFAULT_FILTERS);
  });
});
