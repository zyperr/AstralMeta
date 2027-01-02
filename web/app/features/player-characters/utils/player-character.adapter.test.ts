import { describe, expect, it, vi } from "vitest";
import { assetUrl, hasUnreadableCharacter, toPlayerCharacters } from "./player-character.adapter";
import { characterApi, relicApi } from "./__fixtures__/player-characters";

const BASE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/";

describe("assetUrl", () => {
  it("antepone el repositorio de recursos a una ruta relativa", () => {
    expect(assetUrl("icon/character/1102.png")).toBe(`${BASE}icon/character/1102.png`);
  });
  it("deja pasar una URL del mismo repositorio", () => {
    expect(assetUrl(`${BASE}icon/a.png`)).toBe(`${BASE}icon/a.png`);
  });
  it.each([
    "https://evil.example/a.png",
    "//evil.example/a.png",
    "../secreto.png",
    "icon/../../x.png",
    "/icon/a.png",
    "javascript:alert(1)",
    "icon/a b.png",
    "",
    "   ",
  ])("rechaza %j (next/image solo acepta ese host)", (path) => {
    expect(assetUrl(path)).toBeNull();
  });
  it("null y undefined dan null", () => {
    expect(assetUrl(null)).toBeNull();
    expect(assetUrl(undefined)).toBeNull();
  });
});

describe("toPlayerCharacters (GET /player-characters)", () => {
  it("convierte el personaje completo", () => {
    const [seele] = toPlayerCharacters({ personajes: [characterApi()] }) ?? [];

    expect(seele).toMatchObject({
      id: 1102,
      variantId: 1102,
      gender: "female",
      source: "enka",
      noData: false,
      name: "Seele",
      rarity: 5,
      path: "hunt",
      element: "quantum",
      icon: `${BASE}icon/character/1102.png`,
      portrait: `${BASE}image/character_preview/1102.png`,
      level: 80,
      promotion: 6,
      eidolon: 1,
      enhancedId: null,
      traces: [
        { pointId: 1102001, level: 6 },
        { pointId: 1102101, level: 1 },
      ],
    });
    expect(seele.lightCone).toMatchObject({ id: 23001, name: "En la noche", level: 80, promotion: 6, superimposition: 1 });
    expect(seele.relics[0]).toMatchObject({ slot: "BODY", level: 15, icon: `${BASE}icon/relic/108_2.png` });
    expect(seele.relics[0].set).toMatchObject({ name: "Cazador de hielo", isPlanar: false });
    expect(seele.relics[0].main).toMatchObject({ property: "CriticalDamageBase", value: 0.5184 });
    expect(seele.relics[0].subs).toHaveLength(2);
    expect(seele.relics[0].subs[0]).toMatchObject({ count: 2, upgrades: 1 });
  });

  it("el Trazacaminos: variante impar es masculino y par es femenino (R19)", () => {
    const [male, female] = toPlayerCharacters({
      personajes: [characterApi({ characterId: 8001, varianteId: 8001 }), characterApi({ characterId: 8001, varianteId: 8002 })],
    }) ?? [];
    expect(male.gender).toBe("male");
    expect(female.gender).toBe("female");
  });

  it("un personaje sin datos conserva su id y no inventa nada", () => {
    const [unknown] =
      toPlayerCharacters({
        personajes: [
          characterApi({
            characterId: 9999,
            varianteId: 9999,
            sinDatos: true,
            nombre: null,
            rareza: null,
            via: null,
            elemento: null,
            imagen: null,
            conoDeLuz: null,
            reliquias: [],
          }),
        ],
      }) ?? [];
    expect(unknown).toMatchObject({ id: 9999, noData: true, name: null, rarity: null, path: null, element: null, icon: null, portrait: null, lightCone: null, relics: [] });
  });

  it("una reliquia o un stat sin datos conserva su id", () => {
    const sin = relicApi({
      id: 70001,
      sinDatos: true,
      nombre: null,
      rareza: null,
      icono: null,
      set: null,
      principal: { afijoId: 9, sinDatos: true, propiedad: null, nombre: null, valor: null, esPorcentaje: null },
      substats: [],
    });
    const [pc] = toPlayerCharacters({ personajes: [characterApi({ reliquias: [sin] })] }) ?? [];
    expect(pc.relics[0]).toMatchObject({ id: 70001, noData: true, name: null, icon: null, set: null });
    expect(pc.relics[0].main).toMatchObject({ affixId: 9, noData: true, value: null });
  });

  it("una vía o un elemento que no se reconoce queda en null sin descartar al personaje", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const [pc] = toPlayerCharacters({ personajes: [characterApi({ via: "Nueva", elemento: "Plasma" })] }) ?? [];
    expect(pc).toMatchObject({ name: "Seele", path: null, element: null });
    warn.mockRestore();
  });

  it("el Trazacaminos no muestra el marcador del juego: lleva su nombre y su vía", () => {
    const [pc] =
      toPlayerCharacters({ personajes: [characterApi({ characterId: 8005, varianteId: 8005, nombre: "{NICKNAME}", via: "Shaman" })] }) ?? [];
    expect(pc.name).toBe("Trazacaminos (Armonía)");
  });

  it("una imagen de otro origen no llega a la pantalla", () => {
    const [pc] =
      toPlayerCharacters({
        personajes: [characterApi({ imagen: { icono: "https://evil.example/i.png", vista: "../v.png", retrato: "../r.png" } })],
      }) ?? [];
    expect(pc.icon).toBeNull();
    expect(pc.portrait).toBeNull();
  });

  it("descarta con un aviso el personaje malformado y conserva el resto", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = toPlayerCharacters({
      personajes: [characterApi({ characterId: 1 }), { characterId: "2" }, characterApi({ nivel: 81 }), characterApi({ characterId: 3, varianteId: 3 })],
    });
    expect(result?.map((p) => p.id)).toEqual([1, 3]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("descarta una reliquia en una ranura que no existe", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = toPlayerCharacters({ personajes: [characterApi({ reliquias: [relicApi({ ranura: "CABEZA" })] })] });
    expect(result).toEqual([]);
    warn.mockRestore();
  });

  it("lista vacía es válida", () => {
    expect(toPlayerCharacters({ personajes: [] })).toEqual([]);
  });

  it.each([["texto"], [null], [undefined], [[]], [{}], [{ personajes: "x" }]])("rechaza el cuerpo %j", (body) => {
    expect(toPlayerCharacters(body)).toBeNull();
  });
});

describe("hasUnreadableCharacter: el editor no abre como nuevo a uno guardado que no se puede leer", () => {
  const broken = characterApi({ nivel: 0 });

  it("lo detecta por su id", () => {
    expect(hasUnreadableCharacter({ personajes: [broken] }, 1102)).toBe(true);
  });
  it("si tampoco se puede leer su id, podría ser cualquiera", () => {
    expect(hasUnreadableCharacter({ personajes: [{}] }, 1102)).toBe(true);
  });
  it("otro personaje ilegible no frena a este, ni uno legible o ausente", () => {
    expect(hasUnreadableCharacter({ personajes: [broken] }, 1001)).toBe(false);
    expect(hasUnreadableCharacter({ personajes: [characterApi()] }, 1102)).toBe(false);
    expect(hasUnreadableCharacter({ personajes: [] }, 1102)).toBe(false);
  });
});
