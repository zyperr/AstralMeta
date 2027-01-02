import { describe, expect, it } from "vitest";
import {
  characterCounts,
  displayName,
  upgradesText,
  outcomeMessage,
  removalKind,
  sourceCounts,
  countdownText,
  formatInstant,
  isGoneFromShowcase,
  latestInstant,
  levelLine,
  sanitizeUid,
  secondsUntil,
  uidProblem,
} from "./player-character.utils";
import { toPlayerCharacters } from "./player-character.adapter";
import { characterApi } from "./__fixtures__/player-characters";

const make = (over = {}) => (toPlayerCharacters({ personajes: [characterApi(over)] }) ?? [])[0];

describe("isGoneFromShowcase: ya no aparece en tu vitrina", () => {
  const synced = "2026-12-30T14:05:00.000Z";

  it("Enka con actualización anterior a la última sincronización: ya no aparece", () => {
    expect(isGoneFromShowcase(make({ actualizadoEn: "2026-12-03T10:00:00.000Z" }), synced)).toBe(true);
  });
  it("actualizado en la misma sincronización: sigue visible", () => {
    expect(isGoneFromShowcase(make({ actualizadoEn: synced }), synced)).toBe(false);
  });
  it("actualizado después: sigue visible", () => {
    expect(isGoneFromShowcase(make({ actualizadoEn: "2026-12-30T14:06:00.000Z" }), synced)).toBe(false);
  });
  it("los cargados a mano nunca", () => {
    expect(isGoneFromShowcase(make({ origen: "manual", actualizadoEn: "2026-12-03T10:00:00.000Z" }), synced)).toBe(false);
  });
  it("sin sincronización registrada no se afirma nada", () => {
    expect(isGoneFromShowcase(make({ actualizadoEn: "2026-12-03T10:00:00.000Z" }), null)).toBe(false);
  });
  it("sin fecha de actualización no se afirma nada", () => {
    expect(isGoneFromShowcase(make({ actualizadoEn: null }), synced)).toBe(false);
  });
});

describe("characterCounts", () => {
  const list = (...origins: ("enka" | "manual")[]) =>
    origins.map((origen, i) => make({ characterId: i + 1, varianteId: i + 1, origen }));

  it("guardados, de Enka y a mano", () => {
    expect(characterCounts(list("enka", "enka", "enka", "manual", "manual"))).toBe("5 guardados · 3 de Enka · 2 a mano");
  });
  it("singular y sin partes en cero", () => {
    expect(characterCounts(list("enka"))).toBe("1 guardado · 1 de Enka");
    expect(characterCounts(list("manual"))).toBe("1 guardado · 1 a mano");
  });
  it("sin personajes", () => {
    expect(characterCounts([])).toBe("Ninguno guardado");
  });
});

describe("levelLine", () => {
  it("nivel y Eidolón", () => {
    expect(levelLine(make({ nivel: 80, eidolon: 1 }))).toBe("Nv 80 · E1");
    expect(levelLine(make({ nivel: 70, eidolon: 0 }))).toBe("Nv 70 · E0");
  });
});

describe("UID", () => {
  it("sanitizeUid deja solo 9 dígitos", () => {
    expect(sanitizeUid("6123 4567-89x0")).toBe("612345678");
    expect(sanitizeUid("abc")).toBe("");
  });

  it.each([
    ["", null],
    ["61234567", "El UID tiene 9 dígitos: te falta 1."],
    ["6123", "El UID tiene 9 dígitos: te faltan 5."],
    ["012345678", "El UID no empieza con 0."],
    ["612345678", null],
  ])("uidProblem(%j)", (value, expected) => {
    expect(uidProblem(value)).toBe(expected);
  });
});

describe("cuenta regresiva", () => {
  const now = Date.parse("2026-12-30T14:05:00.000Z");

  it("segundos que faltan, redondeando hacia arriba", () => {
    expect(secondsUntil("2026-12-30T14:05:41.000Z", now)).toBe(41);
    expect(secondsUntil("2026-12-30T14:05:00.400Z", now)).toBe(1);
  });
  it("ya pasó, falta o no es fecha: 0", () => {
    expect(secondsUntil("2026-12-30T14:04:00.000Z", now)).toBe(0);
    expect(secondsUntil(null, now)).toBe(0);
    expect(secondsUntil("mañana", now)).toBe(0);
  });
  it.each([
    [41, "0:41"],
    [9, "0:09"],
    [60, "1:00"],
    [125, "2:05"],
    [0, "0:00"],
  ])("countdownText(%s) → %s", (seconds, text) => expect(countdownText(seconds)).toBe(text));
});

describe("formatInstant", () => {
  const iso = "2026-12-30T14:05:00.000Z";
  const now = Date.parse("2026-12-30T20:00:00.000Z");

  it("fecha corta en español, en la zona indicada", () => {
    expect(formatInstant(iso, { now, timeZone: "UTC" })).toBe("30 dic");
  });
  it("con hora", () => {
    expect(formatInstant(iso, { now, timeZone: "UTC", withTime: true })).toBe("hoy, 14:05");
  });
  it("con hora de otro día", () => {
    expect(formatInstant(iso, { now: Date.parse("2027-01-02T10:00:00.000Z"), timeZone: "UTC", withTime: true })).toBe("30 dic, 14:05");
  });
  it("la zona cambia el resultado", () => {
    expect(formatInstant("2026-12-30T23:30:00.000Z", { now, timeZone: "Asia/Tokyo" })).toBe("31 dic");
  });
  it("una fecha inválida devuelve null", () => {
    expect(formatInstant("x", { now, timeZone: "UTC" })).toBeNull();
  });
});

describe("outcomeMessage: qué se le dice a la persona tras verificar o sincronizar", () => {
  const base = { shown: true, saved: 3, replaced: [] as { characterId: number; name: string | null }[] };

  it("verificar: cuántos personajes llegaron", () => {
    expect(outcomeMessage("verify", base)).toEqual({ tone: "ok", text: "Verificado. Traímos 3 personajes en el mismo paso." });
    expect(outcomeMessage("verify", { ...base, saved: 1 }).text).toBe("Verificado. Traímos 1 personaje en el mismo paso.");
  });

  it("sincronizar: cuántos se guardaron", () => {
    expect(outcomeMessage("sync", base)).toEqual({ tone: "ok", text: "Sincronizamos 3 personajes." });
    expect(outcomeMessage("sync", { ...base, saved: 1 }).text).toBe("Sincronizamos 1 personaje.");
  });

  it("vitrina vacía u oculta (R16): explica cómo mostrarlos y que no se borró nada", () => {
    const hidden = { shown: false, saved: 0, replaced: [] as { characterId: number; name: string | null }[] };
    expect(outcomeMessage("sync", hidden)).toEqual({
      tone: "info",
      text: "No vimos personajes en tu vitrina. En el juego abrí Perfil → Vitrina de personajes y elegí cuáles mostrar; después volvé y sincronizá. No borramos nada de lo que ya tenías guardado.",
    });
    expect(outcomeMessage("verify", hidden).text).toContain("Verificado. No vimos personajes en tu vitrina.");
  });

  it("reemplazados: nombra los personajes a mano que Enka pisó", () => {
    expect(outcomeMessage("sync", { ...base, replaced: [{ characterId: 1303, name: "Aventurina" }] })).toEqual({
      tone: "ok",
      text: "Sincronizamos 3 personajes. Enka reemplazó lo que habías cargado a mano en: Aventurina.",
    });
    expect(
      outcomeMessage("sync", {
        ...base,
        saved: 2,
        replaced: [
          { characterId: 1303, name: "Aventurina" },
          { characterId: 1304, name: "Dr. Ratio" },
        ],
      }).text,
    ).toBe("Sincronizamos 2 personajes. Enka reemplazó lo que habías cargado a mano en: Aventurina, Dr. Ratio.");
  });

  it("verificar también avisa qué reemplazó", () => {
    expect(outcomeMessage("verify", { ...base, replaced: [{ characterId: 1303, name: "Aventurina" }] }).text).toBe(
      "Verificado. Traímos 3 personajes en el mismo paso. Enka reemplazó lo que habías cargado a mano en: Aventurina.",
    );
  });

  it("un personaje sin nombre en el catálogo se nombra por su id", () => {
    expect(outcomeMessage("sync", { ...base, replaced: [{ characterId: 9999, name: null }] }).text).toBe(
      "Sincronizamos 3 personajes. Enka reemplazó lo que habías cargado a mano en: personaje 9999.",
    );
  });

  it("sin reemplazados no dice nada de lo cargado a mano", () => {
    expect(outcomeMessage("sync", base).text).not.toContain("a mano");
  });

  it("sin nada nuevo que guardar", () => {
    expect(outcomeMessage("sync", { shown: true, saved: 0, replaced: [] }).text).toBe("Sincronizamos: no había personajes para guardar.");
  });
});

describe("sourceCounts: qué se borra al desvincular", () => {
  const list = (...origins: ("enka" | "manual")[]) =>
    origins.map((origen, i) => make({ characterId: i + 1, varianteId: i + 1, origen }));
  it("cuenta los de Enka y los cargados a mano", () => {
    expect(sourceCounts(list("enka", "manual", "enka"))).toEqual({ enka: 2, manual: 1 });
    expect(sourceCounts([])).toEqual({ enka: 0, manual: 0 });
  });
});

describe("removalKind (R23): qué pasa al quitar un personaje", () => {
  const synced = "2026-12-30T14:05:00.000Z";
  it("uno de Enka que sigue en la vitrina vuelve en la próxima sincronización", () => {
    expect(removalKind(make({ actualizadoEn: synced }), synced)).toBe("returns");
  });
  it("uno de Enka que ya no aparece no vuelve", () => {
    expect(removalKind(make({ actualizadoEn: "2026-12-03T10:00:00.000Z" }), synced)).toBe("gone");
  });
  it("uno cargado a mano no depende de Enka", () => {
    expect(removalKind(make({ origen: "manual" }), synced)).toBe("manual");
  });
  it("sin sincronización registrada se avisa lo más prudente: puede volver", () => {
    expect(removalKind(make({ actualizadoEn: null }), null)).toBe("returns");
  });
});

describe("displayName: sin datos todavía (R18)", () => {
  it("el nombre del catálogo, o el aviso con el id", () => {
    expect(displayName(make())).toEqual({ title: "Seele", subtitle: null });
    expect(displayName(make({ characterId: 9999, varianteId: 9999, sinDatos: true, nombre: null, rareza: null, via: null, elemento: null, imagen: null, conoDeLuz: null, reliquias: [] }))).toEqual({
      title: "Sin datos todavía",
      subtitle: "Personaje 9999",
    });
  });
});

describe("latestInstant: hasta cuándo se espera", () => {
  it("el más tardío de los dos", () => {
    expect(latestInstant("2026-12-30T14:06:00.000Z", "2026-12-30T14:07:00.000Z")).toBe("2026-12-30T14:07:00.000Z");
    expect(latestInstant("2026-12-30T14:08:00.000Z", "2026-12-30T14:07:00.000Z")).toBe("2026-12-30T14:08:00.000Z");
  });
  it("si falta uno, el otro; si faltan los dos, null", () => {
    expect(latestInstant(null, "2026-12-30T14:07:00.000Z")).toBe("2026-12-30T14:07:00.000Z");
    expect(latestInstant("2026-12-30T14:07:00.000Z", null)).toBe("2026-12-30T14:07:00.000Z");
    expect(latestInstant(null, null)).toBeNull();
  });
});

describe("upgradesText: mejoras de un substat", () => {
  // Enka cuenta la aparición del substat como la primera; el juego solo cuenta las mejoras posteriores.
  it.each([
    [1, "Sin mejoras"],
    [2, "1 mejora"],
    [3, "2 mejoras"],
    [6, "5 mejoras"],
  ])("%i apariciones: %s", (count, text) => {
    expect(upgradesText(count)).toBe(text);
  });
});
