import { describe, expect, it } from "vitest";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierDraft } from "../interfaces/tier-editor.interface";
import { canonicalFromApi, canonicalFromBody, contentVersion } from "./content-version";
import { parsePublishRequest } from "./publish-request";
import {
  addTo,
  clearTiers,
  findPlace,
  isEmptyTierDraft,
  moveToTier,
  nextFocusId,
  parseMode,
  removeFrom,
  searchCharacters,
  shift,
  toTierDraft,
  toTiersRequest,
  unassigned,
} from "./tier-draft";

const VERSION = "a".repeat(64);

const character = (id: number, name = `Personaje ${id}`): PanelCharacter => ({
  id,
  name,
  icon: "",
  element: "ice",
  elementLabel: "Hielo",
  path: "harmony",
  pathLabel: "Armonía",
  hasBuild: false,
  hasSummary: false,
});

const characters = [1, 2, 3, 4, 5].map((id) => character(id));

const entry = (tier: string, position: number, id: number, name?: string) => ({
  tier,
  position,
  character: { id, ...(name && { name }) },
});

const list = (entries: unknown[], extra: Record<string, unknown> = {}) => ({
  mode: "MOC",
  patch: "3.8",
  updatedAt: "2026-12-22T10:00:00.000Z",
  entries,
  ...extra,
});

const draftOf = (tiers: Partial<TierDraft["tiers"]> = {}, patch = "3.8"): TierDraft => ({
  patch,
  tiers: { SS: [], S: [], A: [], B: [], C: [], ...tiers },
});

function read(raw: unknown): TierDraft {
  const result = toTierDraft(raw, characters, "moc");
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.draft;
}

function problems(raw: unknown): string[] {
  const result = toTierDraft(raw, characters, "moc");
  if (result.ok) throw new Error("se esperaban problemas");
  return result.problems;
}

/** Falla si la función modifica su entrada. */
function frozen(draft: TierDraft): TierDraft {
  Object.values(draft.tiers).forEach(Object.freeze);
  Object.freeze(draft.tiers);
  return Object.freeze(draft);
}

describe("parseMode", () => {
  it("lee ?modo= y toma el primero si viene repetido", () => {
    expect(parseMode({ modo: "pure-fiction" })).toBe("pure-fiction");
    expect(parseMode({ modo: ["apocalyptic-shadow", "moc"] })).toBe("apocalyptic-shadow");
  });

  it.each([{}, { modo: "otro" }, { modo: "MOC" }, { modo: ["x", "pure-fiction"] }])(
    "sin un modo válido usa el primero (%j)",
    (params) => {
      expect(parseMode(params)).toBe("moc");
    },
  );
});

describe("toTierDraft", () => {
  it("agrupa por tier y ordena por posición y luego por id", () => {
    const draft = read(
      list([entry("A", 2, 1), entry("SS", 9, 4), entry("A", 1, 3), entry("A", 2, 5), entry("SS", 3, 2)]),
    );
    expect(draft).toEqual(draftOf({ SS: [2, 4], A: [3, 1, 5] }));
  });

  it("un modo sin datos da un borrador vacío con el parche en blanco", () => {
    expect(read(list([], { patch: null, updatedAt: null }))).toEqual(draftOf({}, ""));
  });

  it("nombra al personaje y el tier que no reconoce", () => {
    expect(problems(list([entry("D", 1, 1, "Kafka")]))).toEqual([
      "Personaje 1 (ID 1): el tier “D” no se reconoce.",
    ]);
  });

  it("avisa de un personaje que no está en la lista, con su nombre si viene", () => {
    expect(problems(list([entry("S", 1, 99, "Kafka"), entry("S", 2, 98)]))).toEqual([
      "Kafka (ID 99): no está en la lista de personajes.",
      "Personaje con ID 98: no está en la lista de personajes.",
    ]);
  });

  it("muestra el nombre del Trazacaminos en los problemas", () => {
    expect(problems(list([entry("S", 1, 99, "{NICKNAME}")]))).toEqual([
      "Trazacaminos (ID 99): no está en la lista de personajes.",
    ]);
  });

  it("avisa una vez de cada personaje repetido", () => {
    expect(problems(list([entry("S", 1, 2), entry("A", 1, 2), entry("B", 1, 2)]))).toEqual([
      "Personaje 2 (ID 2): aparece más de una vez.",
    ]);
  });

  it("junta todos los problemas sin omitir ninguno", () => {
    expect(problems(list([entry("D", 1, 99), entry("S", 1, 1), entry("S", 2, 1)]))).toEqual([
      "Personaje con ID 99: el tier “D” no se reconoce.",
      "Personaje con ID 99: no está en la lista de personajes.",
      "Personaje 1 (ID 1): aparece más de una vez.",
    ]);
  });

  it.each<[string, unknown, string]>([
    ["nada", undefined, "La respuesta de la tier list no tiene la estructura esperada."],
    ["sin entradas", { mode: "MOC", patch: null }, "La respuesta de la tier list no tiene la estructura esperada."],
    ["otro modo", list([], { mode: "PURE_FICTION" }), "La respuesta es del modo “PURE_FICTION” y se esperaba “MOC”."],
    ["parche numérico", list([], { patch: 3.8 }), "El parche recibido no es un texto."],
    ["entrada nula", list([null]), "La entrada 1 de la tier list no tiene la estructura esperada."],
    ["sin personaje", list([{ tier: "S", position: 1 }]), "La entrada 1 de la tier list no identifica a un personaje."],
    ["posición rara", list([{ tier: "S", position: "1", character: { id: 1 } }]), "Personaje 1 (ID 1): la posición “1” no es válida."],
  ])("bloquea %s", (_, raw, message) => {
    expect(problems(raw)).toEqual([message]);
  });
});

describe("edición del borrador", () => {
  const draft = () => frozen(draftOf({ SS: [1], A: [2, 3, 4] }));

  it("ubica a un personaje", () => {
    expect(findPlace(draft(), 3)).toEqual({ tier: "A", index: 1, count: 3 });
    expect(findPlace(draft(), 5)).toBeNull();
  });

  it("agrega al final del tier y nunca duplica", () => {
    expect(addTo(draft(), 5, "A").tiers.A).toEqual([2, 3, 4, 5]);
    const base = draft();
    expect(addTo(base, 1, "C")).toBe(base);
  });

  it("mueve al final del tier nuevo", () => {
    const next = moveToTier(draft(), 2, "SS");
    expect(next.tiers.SS).toEqual([1, 2]);
    expect(next.tiers.A).toEqual([3, 4]);
  });

  it("mover al mismo tier o a alguien sin ubicar no cambia nada", () => {
    const base = draft();
    expect(moveToTier(base, 2, "A")).toBe(base);
    expect(moveToTier(base, 5, "S")).toBe(base);
  });

  it("adelanta y atrasa un puesto, con topes", () => {
    expect(shift(draft(), 3, -1).tiers.A).toEqual([3, 2, 4]);
    expect(shift(draft(), 3, 1).tiers.A).toEqual([2, 4, 3]);
    const base = draft();
    expect(shift(base, 2, -1)).toBe(base);
    expect(shift(base, 4, 1)).toBe(base);
    expect(shift(base, 5, 1)).toBe(base);
  });

  it("quita y sabe si queda vacío", () => {
    expect(removeFrom(draft(), 3).tiers.A).toEqual([2, 4]);
    const base = draft();
    expect(removeFrom(base, 5)).toBe(base);
    expect(isEmptyTierDraft(base)).toBe(false);
    expect(isEmptyTierDraft(removeFrom(draftOf({ B: [1] }), 1))).toBe(true);
  });

  it("lista a los que no están asignados en su orden", () => {
    expect(unassigned(characters, draft()).map((item) => item.id)).toEqual([5]);
  });

  it("busca sin distinguir acentos ni mayúsculas", () => {
    const people = [character(1, "Acherón"), character(2, "Sushang")];
    expect(searchCharacters(people, "  ACHERON ").map((item) => item.id)).toEqual([1]);
    expect(searchCharacters(people, "")).toHaveLength(2);
  });

  it("elige el retrato que recibe el foco", () => {
    expect(nextFocusId([1, 2, 3], 2)).toBe(3);
    expect(nextFocusId([1, 2, 3], 3)).toBe(2);
    expect(nextFocusId([1], 1)).toBeNull();
    expect(nextFocusId([1, 2], 9)).toBeNull();
  });
});

describe("toTiersRequest", () => {
  it("numera las posiciones desde 1 dentro de cada tier", () => {
    expect(toTiersRequest("pure-fiction", draftOf({ A: [3, 1], SS: [2] }), VERSION)).toEqual({
      target: { kind: "tiers", mode: "pure-fiction" },
      version: VERSION,
      body: {
        patch: "3.8",
        entries: [
          { characterId: 2, tier: "SS", position: 1 },
          { characterId: 3, tier: "A", position: 1 },
          { characterId: 1, tier: "A", position: 2 },
        ],
      },
    });
  });

  it("lo leído y vuelto a armar es el mismo contenido y pasa la validación", () => {
    const raw = list([entry("A", 7, 1), entry("A", 2, 3), entry("C", 1, 5)]);
    const request = toTiersRequest("moc", read(raw), VERSION);
    expect(parsePublishRequest(request).ok).toBe(true);
    expect(contentVersion(canonicalFromBody(request))).toBe(
      contentVersion(canonicalFromApi({ kind: "tiers", mode: "moc" }, raw)!),
    );
  });
});

describe("clearTiers", () => {
  it("deja a todos sin asignar y conserva el parche", () => {
    const full: TierDraft = { patch: "3.8", tiers: { SS: [1], S: [2, 3], A: [], B: [4], C: [5] } };
    expect(clearTiers(full)).toEqual({ patch: "3.8", tiers: { SS: [], S: [], A: [], B: [], C: [] } });
    expect(isEmptyTierDraft(clearTiers(full))).toBe(true);
  });
});
