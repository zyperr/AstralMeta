import { describe, expect, it } from "vitest";
import type { BuildDraft, BuildItem, CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildKind } from "../interfaces/publish.interface";
import {
  addItems,
  buildError,
  canMove,
  clearBuild,
  findLongNote,
  isBuildEmpty,
  MAX_BUILD_ITEMS,
  moveItem,
  moveItemTo,
  normalizeBuild,
  noteSummary,
  parseLightCones,
  parseRelicSets,
  placementOf,
  readBuildDraft,
  restoreDraft,
  removeItems,
  searchCatalog,
  setItemNote,
  setItemPriority,
  setItemsPriority,
  toBuildsRequest,
  toggleMainStat,
} from "./build-draft";
import { canonicalFromApi, canonicalFromBody } from "./content-version";
import { parsePublishRequest } from "./publish-request";

const EMPTY_STATS = { BODY: [], FOOT: [], NECK: [], OBJECT: [] };

function draftWith(partial: Partial<BuildDraft> = {}): BuildDraft {
  return {
    patch: "3.2",
    items: { light_cone: [], relic_set: [], planar: [], ...partial.items },
    mainStats: { ...EMPTY_STATS, ...partial.mainStats },
    ...(partial.patch !== undefined && { patch: partial.patch }),
  };
}

const item = (id: number, priority: BuildItem["priority"], note = ""): BuildItem => ({
  id,
  name: `Ítem ${id}`,
  icon: `icon/${id}.png`,
  priority,
  note,
});

const catalogItem = (id: number, name: string, path: CatalogItem["path"] = null): CatalogItem => ({
  id,
  name,
  icon: `icon/${id}.png`,
  path,
});

function apiResponse(overrides: Record<string, unknown> = {}) {
  return {
    patch: "3.2",
    basis: {},
    light_cones: [
      {
        priority: "S",
        position: 1,
        note: "Firma",
        light_cone: { id: 23001, name: "En la noche", icon: "icon/light_cone/23001.png" },
      },
    ],
    relic_sets: [
      {
        priority: "A",
        position: 1,
        note: null,
        set: { id: 102, name: "Genio", icon: "icon/relic/102.png" },
      },
    ],
    planars: [],
    main_stats: [
      { slot: "HEAD", options: [{ type: "HPDelta" }] },
      { slot: "BODY", options: [{ type: "CriticalChanceBase" }, { type: "CriticalDamageBase" }] },
    ],
    issues: [],
    ...overrides,
  };
}

describe("readBuildDraft", () => {
  it("convierte la respuesta del panel en un borrador, sin cabeza ni manos", () => {
    expect(readBuildDraft(apiResponse())).toEqual({
      ok: true,
      draft: {
        patch: "3.2",
        items: {
          light_cone: [
            { id: 23001, name: "En la noche", icon: "icon/light_cone/23001.png", priority: "S", note: "Firma" },
          ],
          relic_set: [{ id: 102, name: "Genio", icon: "icon/relic/102.png", priority: "A", note: "" }],
          planar: [],
        },
        mainStats: { ...EMPTY_STATS, BODY: ["CriticalChanceBase", "CriticalDamageBase"] },
      },
    });
  });

  it("sin build guardada devuelve un borrador vacío con parche vacío", () => {
    const raw = apiResponse({ patch: null, light_cones: [], relic_sets: [], main_stats: [] });
    expect(readBuildDraft(raw)).toEqual({ ok: true, draft: draftWith({ patch: "" }) });
  });

  it("bloquea con los mensajes de la API cuando hay datos guardados que no puede mostrar", () => {
    const issues = ['Torso: "SpeedDelta" no es una estadística principal válida. Opciones: X'];
    expect(readBuildDraft(apiResponse({ issues }))).toEqual({ ok: false, reasons: issues });
  });

  it("bloquea si la estructura no es la esperada", () => {
    const reasons = ["La build guardada no tiene la estructura esperada."];
    expect(readBuildDraft(apiResponse({ issues: undefined }))).toEqual({ ok: false, reasons });
    expect(readBuildDraft(apiResponse({ light_cones: [{ priority: "S" }] }))).toEqual({
      ok: false,
      reasons,
    });
    expect(readBuildDraft(null)).toEqual({ ok: false, reasons });
  });

  it("bloquea una ranura o prioridad desconocida y una nota demasiado larga", () => {
    const result = readBuildDraft(
      apiResponse({
        main_stats: [{ slot: "TAIL", options: [{ type: "X" }] }],
        relic_sets: [
          { priority: "C", position: 1, note: null, set: { id: 1, name: "Uno", icon: "a" } },
          { priority: "B", position: 2, note: "x".repeat(281), set: { id: 2, name: "Dos", icon: "b" } },
        ],
      }),
    );
    expect(result).toEqual({
      ok: false,
      reasons: [
        "Uno tiene una prioridad desconocida: C.",
        "La nota de Dos supera los 280 caracteres.",
        "Tiene estadísticas principales en una ranura desconocida: TAIL.",
      ],
    });
  });
});

describe("edición", () => {
  it("agrega al final de su prioridad y no repite ni supera 30 recomendaciones", () => {
    const draft = draftWith({ items: { light_cone: [item(1, "S"), item(2, "B")], relic_set: [], planar: [] } });
    const added = addItems(draft, "light_cone", [{ item: catalogItem(3, "Tres"), priority: "S" }]);
    expect(added.items.light_cone.map(({ id }) => id)).toEqual([1, 3, 2]);
    expect(added.items.light_cone[1]).toEqual({ id: 3, name: "Tres", icon: "icon/3.png", priority: "S", note: "" });
    expect(addItems(added, "light_cone", [{ item: catalogItem(3, "Tres"), priority: "A" }])).toBe(added);

    const full = draftWith({
      items: { light_cone: Array.from({ length: 30 }, (_, i) => item(i + 1, "A")), relic_set: [], planar: [] },
    });
    expect(addItems(full, "planar", [{ item: catalogItem(99, "Plano"), priority: "S" }])).toBe(full);
  });

  it("cambiar la prioridad lleva el ítem al final de la nueva", () => {
    const draft = draftWith({
      items: { light_cone: [item(1, "S"), item(2, "A"), item(3, "B")], relic_set: [], planar: [] },
    });
    const changed = setItemPriority(draft, "light_cone", 3, "S");
    expect(changed.items.light_cone.map(({ id, priority }) => `${id}${priority}`)).toEqual(["1S", "3S", "2A"]);
  });

  it("mueve solo dentro de la misma prioridad", () => {
    const draft = draftWith({
      items: { light_cone: [item(1, "S"), item(2, "S"), item(3, "A")], relic_set: [], planar: [] },
    });
    expect(canMove(draft, "light_cone", 2, -1)).toBe(true);
    expect(canMove(draft, "light_cone", 2, 1)).toBe(false);
    expect(canMove(draft, "light_cone", 1, -1)).toBe(false);
    expect(moveItem(draft, "light_cone", 2, -1).items.light_cone.map(({ id }) => id)).toEqual([2, 1, 3]);
    expect(moveItem(draft, "light_cone", 2, 1)).toBe(draft);
  });

  it("cambia la nota y quita ítems", () => {
    const draft = draftWith({ items: { light_cone: [item(1, "S"), item(2, "A")], relic_set: [], planar: [] } });
    expect(setItemNote(draft, "light_cone", 2, "Nota").items.light_cone[1].note).toBe("Nota");
    expect(removeItems(draft, "light_cone", [1]).items.light_cone.map(({ id }) => id)).toEqual([2]);
  });

  it("alterna principales en orden de preferencia, con máximo 3", () => {
    let draft = draftWith();
    for (const type of ["A", "B", "C", "D"]) draft = toggleMainStat(draft, "BODY", type);
    expect(draft.mainStats.BODY).toEqual(["A", "B", "C"]);
    expect(toggleMainStat(draft, "BODY", "B").mainStats.BODY).toEqual(["A", "C"]);
  });
});

describe("validación y pedido", () => {
  it("vacía solo sin ítems ni principales", () => {
    expect(isBuildEmpty(draftWith())).toBe(true);
    expect(isBuildEmpty(draftWith({ mainStats: { ...EMPTY_STATS, FOOT: ["SpeedDelta"] } }))).toBe(false);
  });

  it("normaliza recortando las notas", () => {
    const draft = draftWith({ items: { light_cone: [item(1, "S", "  hola  ")], relic_set: [], planar: [] } });
    expect(normalizeBuild(draft).items.light_cone[0].note).toBe("hola");
  });

  it("avisa principales sin builds y notas largas", () => {
    expect(buildError(draftWith({ mainStats: { ...EMPTY_STATS, FOOT: ["SpeedDelta"] } }))).toBe(
      "Las estadísticas principales necesitan al menos un cono o set. Agregá uno o quitalas.",
    );
    const long = draftWith({ items: { light_cone: [item(7, "S", "x".repeat(281))], relic_set: [], planar: [] } });
    expect(buildError(long)).toBe("La nota de Ítem 7 supera los 280 caracteres. Acortala.");
    expect(buildError(draftWith())).toBeNull();
  });

  it("arma el cuerpo del PUT con posiciones por tipo y sin notas ni ranuras vacías", () => {
    const draft = draftWith({
      items: {
        light_cone: [item(1, "S", " Firma "), item(2, "A")],
        relic_set: [item(102, "S")],
        planar: [],
      },
      mainStats: { ...EMPTY_STATS, BODY: ["CriticalChanceBase"] },
    });
    expect(toBuildsRequest(1102, draft, "v1")).toEqual({
      target: { kind: "builds", characterId: 1102 },
      version: "v1",
      body: {
        patch: "3.2",
        builds: [
          { kind: "light_cone", itemId: 1, priority: "S", position: 1, note: "Firma" },
          { kind: "light_cone", itemId: 2, priority: "A", position: 2 },
          { kind: "relic_set", itemId: 102, priority: "S", position: 1 },
        ],
        mainStats: { BODY: ["CriticalChanceBase"] },
      },
    });
  });
});

describe("clearBuild", () => {
  it("quita ítems y principales, conserva el parche y se puede publicar", () => {
    const full = draftWith({
      items: { light_cone: [item(1, "S")], relic_set: [item(2, "A")], planar: [item(3, "B")] },
      mainStats: { ...EMPTY_STATS, FOOT: ["SpeedDelta"] },
    });
    expect(clearBuild(full)).toEqual(draftWith());
    expect(isBuildEmpty(clearBuild(full))).toBe(true);
    expect(buildError(clearBuild(full))).toBeNull();
  });
});

describe("ida y vuelta", () => {
  it("publicar sin cambios una build guardada conserva todo su contenido", () => {
    const cone = (id: number, priority: string, position: number, note: string | null) => ({
      priority,
      position,
      note,
      light_cone: { id, name: `Cono ${id}`, icon: `icon/${id}.png` },
    });
    const set = (id: number, priority: string, position: number, note: string | null) => ({
      priority,
      position,
      note,
      set: { id, name: `Set ${id}`, icon: `icon/${id}.png` },
    });
    const raw = apiResponse({
      light_cones: [cone(3, "S", 1, "Primera\nsegunda línea"), cone(1, "S", 4, null), cone(2, "B", 2, null)],
      relic_sets: [set(102, "A", 1, "Con SPD")],
      planars: [set(306, "S", 1, null), set(301, "A", 1, null)],
      main_stats: [
        { slot: "HAND", options: [{ type: "AttackDelta" }] },
        { slot: "BODY", options: [{ type: "CriticalDamageBase" }, { type: "CriticalChanceBase" }] },
        { slot: "OBJECT", options: [{ type: "AttackAddedRatio" }] },
      ],
    });

    const read = readBuildDraft(raw);
    if (!read.ok) throw new Error(read.reasons.join());
    const parsed = parsePublishRequest(
      toBuildsRequest(1102, normalizeBuild(read.draft), "a".repeat(64)),
    );
    if (!parsed.ok) throw new Error(parsed.messages.join());

    expect(canonicalFromBody(parsed.request)).toBe(
      canonicalFromApi({ kind: "builds", characterId: 1102 }, raw),
    );
  });
});

describe("catálogo", () => {
  it("lee los conos con su vía y los sets separados por tipo", () => {
    expect(
      parseLightCones({ data: [{ id: 1, name: "Uno", icon: "a", path: "Rogue" }, { id: 2, name: "Dos", icon: "b", path: "Nueva" }] }),
    ).toEqual([
      { id: 1, name: "Uno", icon: "a", path: "hunt" },
      { id: 2, name: "Dos", icon: "b", path: null },
    ]);
    expect(
      parseRelicSets({
        data: [
          { id: 102, name: "Genio", icon: "c", is_planar: false },
          { id: 306, name: "Plano", icon: "d", is_planar: true },
        ],
      }),
    ).toEqual({
      relic_set: [{ id: 102, name: "Genio", icon: "c", path: null }],
      planar: [{ id: 306, name: "Plano", icon: "d", path: null }],
    });
    expect(parseLightCones({ data: [{ id: "1" }] })).toBeNull();
    expect(parseRelicSets([])).toBeNull();
  });

  it("busca sin tildes, filtra por vía y excluye lo agregado", () => {
    const items = [catalogItem(1, "Canción", "hunt"), catalogItem(2, "Cantar", "harmony"), catalogItem(3, "Otro", "hunt")];
    expect(searchCatalog(items, "cancion", "hunt", new Set()).map(({ id }) => id)).toEqual([1]);
    expect(searchCatalog(items, "can", null, new Set([1])).map(({ id }) => id)).toEqual([2]);
  });
});

const ids = (draft: BuildDraft, kind: BuildKind = "light_cone") => draft.items[kind].map((entry) => entry.id);
const placed = (draft: BuildDraft, kind: BuildKind = "light_cone") =>
  draft.items[kind].map((entry) => `${entry.priority}${entry.id}`);

describe("addItems (lote)", () => {
  const base = draftWith({ items: { light_cone: [item(1, "S"), item(2, "A"), item(3, "B")], relic_set: [], planar: [] } });

  it("cada ítem entra al final de su prioridad, en el orden marcado", () => {
    const next = addItems(base, "light_cone", [
      { item: catalogItem(10, "Diez"), priority: "B" },
      { item: catalogItem(11, "Once"), priority: "S" },
      { item: catalogItem(12, "Doce"), priority: "B" },
      { item: catalogItem(13, "Trece"), priority: "A" },
    ]);
    expect(placed(next)).toEqual(["S1", "S11", "A2", "A13", "B3", "B10", "B12"]);
    expect(next.items.light_cone.find((entry) => entry.id === 10)).toEqual({
      id: 10,
      name: "Diez",
      icon: "icon/10.png",
      priority: "B",
      note: "",
    });
  });

  it("no toca el borrador original ni las demás secciones", () => {
    const before = structuredClone(base);
    const next = addItems(base, "planar", [{ item: catalogItem(5, "Cinco"), priority: "S" }]);
    expect(base).toEqual(before);
    expect(next.items.light_cone).toBe(base.items.light_cone);
    expect(ids(next, "planar")).toEqual([5]);
  });

  it("ignora lo que ya está y los repetidos del propio lote", () => {
    const next = addItems(base, "light_cone", [
      { item: catalogItem(2, "Dos"), priority: "S" },
      { item: catalogItem(20, "Veinte"), priority: "S" },
      { item: catalogItem(20, "Veinte"), priority: "B" },
    ]);
    expect(placed(next)).toEqual(["S1", "S20", "A2", "B3"]);
  });

  it("devuelve el mismo borrador si no hay nada que agregar", () => {
    expect(addItems(base, "light_cone", [])).toBe(base);
    expect(addItems(base, "light_cone", [{ item: catalogItem(1, "Uno"), priority: "A" }])).toBe(base);
  });

  it("todo o nada: si no entra completo en los 30, no agrega ninguno", () => {
    const many = Array.from({ length: MAX_BUILD_ITEMS - 2 }, (_, index) => item(100 + index, "A"));
    const nearFull = draftWith({ items: { light_cone: many, relic_set: [item(1, "S")], planar: [] } });
    const three = [1, 2, 3].map((id) => ({ item: catalogItem(id, `N${id}`), priority: "S" as const }));
    expect(addItems(nearFull, "planar", three)).toBe(nearFull);
    const two = addItems(nearFull, "planar", three.slice(0, 1));
    expect(ids(two, "planar")).toEqual([1]);
    expect(addItems(two, "planar", [{ item: catalogItem(9, "N9"), priority: "S" }])).toBe(two);
  });

  it("los 30 cuentan entre conos, sets y ornamentos juntos", () => {
    const full = draftWith({
      items: {
        light_cone: Array.from({ length: 10 }, (_, index) => item(index + 1, "S")),
        relic_set: Array.from({ length: 10 }, (_, index) => item(index + 1, "S")),
        planar: Array.from({ length: 9 }, (_, index) => item(index + 1, "S")),
      },
    });
    expect(ids(addItems(full, "planar", [{ item: catalogItem(50, "Uno"), priority: "B" }]), "planar")).toHaveLength(10);
    expect(
      addItems(full, "planar", [
        { item: catalogItem(50, "Uno"), priority: "B" },
        { item: catalogItem(51, "Dos"), priority: "B" },
      ]),
    ).toBe(full);
  });
});

describe("moveItemTo (prioridad y puesto)", () => {
  const base = draftWith({
    items: { light_cone: [item(1, "S", "uno"), item(2, "S"), item(3, "A"), item(4, "A"), item(5, "B")], relic_set: [], planar: [] },
  });

  it("placementOf da la prioridad y el puesto dentro de ella", () => {
    expect(placementOf(base, "light_cone", 4)).toEqual({ priority: "A", index: 1 });
    expect(placementOf(base, "light_cone", 99)).toBeNull();
  });

  it("mueve dentro de la misma prioridad", () => {
    expect(placed(moveItemTo(base, "light_cone", 2, { priority: "S", index: 0 }))).toEqual(["S2", "S1", "A3", "A4", "B5"]);
  });

  it("cambia de prioridad y se coloca en el puesto pedido, con su nota", () => {
    const next = moveItemTo(base, "light_cone", 1, { priority: "A", index: 1 });
    expect(placed(next)).toEqual(["S2", "A3", "A1", "A4", "B5"]);
    expect(next.items.light_cone.find((entry) => entry.id === 1)).toMatchObject({ priority: "A", note: "uno" });
  });

  it("entra a una prioridad vacía", () => {
    const sparse = draftWith({ items: { light_cone: [item(1, "S"), item(2, "B")], relic_set: [], planar: [] } });
    expect(placed(moveItemTo(sparse, "light_cone", 1, { priority: "A", index: 0 }))).toEqual(["A1", "B2"]);
    expect(placementOf(moveItemTo(sparse, "light_cone", 1, { priority: "A", index: 0 }), "light_cone", 1)).toEqual({
      priority: "A",
      index: 0,
    });
  });

  it("un puesto fuera de rango se acota al final de la prioridad", () => {
    expect(placed(moveItemTo(base, "light_cone", 1, { priority: "B", index: 99 }))).toEqual(["S2", "A3", "A4", "B5", "B1"]);
    expect(placed(moveItemTo(base, "light_cone", 5, { priority: "A", index: -4 }))).toEqual(["S1", "S2", "A5", "A3", "A4"]);
  });

  it("devuelve el mismo borrador si queda donde estaba o el ítem no existe", () => {
    expect(moveItemTo(base, "light_cone", 2, { priority: "S", index: 1 })).toBe(base);
    expect(moveItemTo(base, "light_cone", 99, { priority: "S", index: 0 })).toBe(base);
  });
});

describe("setItemsPriority y removeItems (varios a la vez)", () => {
  const base = draftWith({
    items: {
      light_cone: [item(1, "S", "a"), item(2, "S"), item(3, "A", "c"), item(4, "B"), item(5, "B")],
      relic_set: [item(9, "S")],
      planar: [],
    },
  });

  it("pasa varios a otra prioridad: al final de ella, en el orden pedido, sin perder notas", () => {
    const next = setItemsPriority(base, "light_cone", [1, 4, 3], "A");
    expect(placed(next)).toEqual(["S2", "A3", "A1", "A4", "B5"]);
    expect(next.items.light_cone.find((entry) => entry.id === 1)?.note).toBe("a");
    expect(next.items.light_cone.find((entry) => entry.id === 3)?.note).toBe("c");
  });

  it("no toca a los que ya tienen esa prioridad ni a los inexistentes", () => {
    expect(setItemsPriority(base, "light_cone", [3, 77], "A")).toBe(base);
    expect(setItemsPriority(base, "light_cone", [], "S")).toBe(base);
  });

  it("quita varios y deja lo demás intacto", () => {
    const next = removeItems(base, "light_cone", [2, 4, 77]);
    expect(placed(next)).toEqual(["S1", "A3", "B5"]);
    expect(next.items.relic_set).toBe(base.items.relic_set);
  });

  it("devuelve el mismo borrador si no quita nada", () => {
    expect(removeItems(base, "light_cone", [])).toBe(base);
    expect(removeItems(base, "light_cone", [77])).toBe(base);
  });
});

describe("noteSummary (nota plegada)", () => {
  it("sin nota o solo espacios no hay nada que mostrar", () => {
    expect(noteSummary("")).toMatchObject({ has: false, line: "", length: 0, over: false, excess: 0 });
    expect(noteSummary("  \n ")).toMatchObject({ has: false, line: "", over: false });
  });

  it("una nota corta se muestra entera", () => {
    expect(noteSummary("Prioriza la velocidad.")).toMatchObject({ has: true, line: "Prioriza la velocidad.", over: false });
  });

  it("la línea se corta a 60 caracteres con puntos suspensivos", () => {
    const summary = noteSummary("a".repeat(75));
    expect(summary.line).toBe(`${"a".repeat(60)}…`);
    expect(noteSummary("b".repeat(60)).line).toBe("b".repeat(60));
  });

  it("varias líneas y espacios repetidos quedan en una sola línea", () => {
    expect(noteSummary("  primera\n\nsegunda \t tercera ").line).toBe("primera segunda tercera");
  });

  it("corta por caracteres, sin partir un emoji", () => {
    const line = noteSummary("😀".repeat(70)).line;
    expect(line).toBe(`${"😀".repeat(60)}…`);
  });

  it("avisa cuando pasa de 280 y cuánto se pasa, contando lo que se publica (sin espacios de los bordes)", () => {
    expect(noteSummary("x".repeat(280))).toMatchObject({ over: false, length: 280, excess: 0 });
    expect(noteSummary("x".repeat(312))).toMatchObject({ over: true, length: 312, excess: 32 });
    expect(noteSummary(`${"x".repeat(280)}   \n`).over).toBe(false);
    expect(noteSummary("😀".repeat(281)).over).toBe(true);
  });
});

describe("findLongNote", () => {
  const long = "x".repeat(281);

  it("es null si ninguna nota se pasa", () => {
    expect(findLongNote(draftWith({ items: { light_cone: [item(1, "S", "ok")], relic_set: [], planar: [] } }))).toBeNull();
  });

  it("devuelve la primera que se pasa, con su sección y su nombre", () => {
    const draft = draftWith({
      items: { light_cone: [item(1, "S")], relic_set: [item(2, "A", long), item(3, "A", long)], planar: [item(4, "B", long)] },
    });
    expect(findLongNote(draft)).toEqual({ kind: "relic_set", id: 2, name: "Ítem 2" });
  });

  it("cuenta la nota sin espacios de los bordes, como buildError", () => {
    const draft = draftWith({ items: { light_cone: [item(1, "S", `${"x".repeat(280)}  `)], relic_set: [], planar: [] } });
    expect(findLongNote(draft)).toBeNull();
    expect(buildError(draft)).toBeNull();
  });

  it("buildError sigue nombrando la nota larga", () => {
    const draft = draftWith({ items: { light_cone: [item(1, "S", long)], relic_set: [], planar: [] } });
    expect(buildError(draft)).toBe("La nota de Ítem 1 supera los 280 caracteres. Acortala.");
  });
});

describe("setItemNote", () => {
  const base = draftWith({ items: { light_cone: [item(1, "S", "igual"), item(2, "A")], relic_set: [], planar: [] } });

  it("cambia solo la nota de ese ítem", () => {
    const next = setItemNote(base, "light_cone", 2, "nueva");
    expect(next.items.light_cone.map((entry) => entry.note)).toEqual(["igual", "nueva"]);
    expect(base.items.light_cone[1].note).toBe("");
  });

  it("devuelve el mismo borrador si la nota no cambia o el ítem no existe", () => {
    expect(setItemNote(base, "light_cone", 1, "igual")).toBe(base);
    expect(setItemNote(base, "light_cone", 99, "x")).toBe(base);
  });
});

describe("restoreDraft (deshacer)", () => {
  it("vuelve a los ítems y las estadísticas de antes, pero conserva el parche de ahora", () => {
    const before = draftWith({
      patch: "3.2",
      items: { light_cone: [item(1, "S")], relic_set: [], planar: [] },
      mainStats: { BODY: ["CRIT"], FOOT: [], NECK: [], OBJECT: [] },
    });
    const now = { ...draftWith({ patch: "3.3", items: { light_cone: [item(1, "A"), item(2, "B")], relic_set: [], planar: [] } }) };
    const restored = restoreDraft(now, before);
    expect(restored.patch).toBe("3.3");
    expect(restored.items).toBe(before.items);
    expect(restored.mainStats).toBe(before.mainStats);
  });

  it("no toca los borradores originales", () => {
    const before = draftWith({ patch: "1" });
    const now = draftWith({ patch: "2" });
    restoreDraft(now, before);
    expect(before.patch).toBe("1");
    expect(now.patch).toBe("2");
  });
});
