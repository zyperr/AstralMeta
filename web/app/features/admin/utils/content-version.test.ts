import { describe, expect, it } from "vitest";
import type { PublishRequest } from "../interfaces/publish.interface";
import { canonicalFromApi, canonicalFromBody, contentVersion } from "./content-version";

const VERSION = "0".repeat(64);
const tiersTarget = { kind: "tiers", mode: "moc" } as const;
const buildsTarget = { kind: "builds", characterId: 1001 } as const;
const summaryTarget = { kind: "summary", characterId: 1001 } as const;

const entry = (id: number, tier: string, position: number) => ({
  tier,
  position,
  character: { id, name: `P${id}`, icon: "x.png" },
});

const tierList = (entries: unknown[], patch: string | null = "3.8") => ({
  mode: "MOC",
  patch,
  updatedAt: "2026-12-01T00:00:00.000Z",
  entries,
});

const tiersRequest = (
  entries: Extract<PublishRequest, { target: { kind: "tiers" } }>["body"]["entries"],
  patch = "3.8",
): PublishRequest => ({ target: tiersTarget, version: VERSION, body: { patch, entries } });

const cone = (id: number, priority: string, position: number, note: string | null = null) => ({
  priority,
  position,
  note,
  light_cone: { id, name: "Cono", icon: "c.png" },
});
const set = (id: number, priority: string, position: number) => ({
  priority,
  position,
  note: null,
  set: { id, name: "Set" },
  impact: { two: [], four: null },
});
const mainStat = (slot: string, ...types: string[]) => ({
  slot,
  options: types.map((type) => ({ type, name: type, value_at_15: 1 })),
});

const apiBuilds = (over: Record<string, unknown> = {}) => ({
  patch: "3.8",
  basis: { level: 80 },
  light_cones: [cone(23000, "S", 1, "Mejor"), cone(21000, "A", 2)],
  relic_sets: [set(101, "S", 1)],
  planars: [set(301, "B", 1)],
  main_stats: [
    mainStat("HEAD", "HPDelta"),
    mainStat("HAND", "AttackDelta"),
    mainStat("BODY", "CriticalChanceBase", "CriticalDamageBase"),
    mainStat("FOOT", "SpeedDelta"),
  ],
  ...over,
});

const buildsRequest: PublishRequest = {
  target: buildsTarget,
  version: VERSION,
  body: {
    patch: "3.8",
    builds: [
      { kind: "planar", itemId: 301, priority: "B", position: 9 },
      { kind: "light_cone", itemId: 21000, priority: "A", position: 1 },
      { kind: "relic_set", itemId: 101, priority: "S", position: 1 },
      { kind: "light_cone", itemId: 23000, priority: "S", position: 5, note: "Mejor" },
    ],
    mainStats: { FOOT: ["SpeedDelta"], BODY: ["CriticalChanceBase", "CriticalDamageBase"] },
  },
};

const summary = { pros: ["Daño", "Área"], cons: ["Frágil"], patch: "3.8" };
const summaryRequest: PublishRequest = { target: summaryTarget, version: VERSION, body: summary };

describe("canonicalFromApi y canonicalFromBody: tiers", () => {
  const api = tierList([entry(2, "SS", 4), entry(1, "SS", 9), entry(3, "A", 2)]);
  const body = tiersRequest([
    { characterId: 3, tier: "A", position: 1 },
    { characterId: 1, tier: "SS", position: 2 },
    { characterId: 2, tier: "SS", position: 1 },
  ]);

  it("coinciden con el mismo contenido, sin importar huecos ni el orden de la lista", () => {
    expect(canonicalFromApi(tiersTarget, api)).toBe(canonicalFromBody(body));
  });

  it("aceptan la lista de GET tiers?mode= y eligen el modo pedido", () => {
    expect(canonicalFromApi(tiersTarget, [api])).toBe(canonicalFromBody(body));
  });

  it("no dependen de fechas, nombres ni imágenes", () => {
    const synced = tierList(
      [entry(2, "SS", 4), entry(1, "SS", 9), entry(3, "A", 2)].map((item) => ({
        ...item,
        character: { id: item.character.id, name: "Otro", icon: "otro.png" },
      })),
    );
    synced.updatedAt = "2027-01-01T00:00:00.000Z";
    expect(canonicalFromApi(tiersTarget, synced)).toBe(canonicalFromApi(tiersTarget, api));
  });

  it.each([
    ["el orden dentro de un tier", tierList([entry(1, "SS", 1), entry(2, "SS", 2), entry(3, "A", 1)])],
    ["el tier", tierList([entry(2, "SS", 1), entry(1, "S", 1), entry(3, "A", 1)])],
    ["el parche", tierList([entry(2, "SS", 4), entry(1, "SS", 9), entry(3, "A", 2)], "3.9")],
    ["un tier desconocido", tierList([entry(2, "SS", 4), entry(1, "SS", 9), entry(3, "A", 2), entry(4, "D", 1)])],
  ])("cambian si cambia %s", (_, changed) => {
    expect(canonicalFromApi(tiersTarget, changed)).not.toBeNull();
    expect(canonicalFromApi(tiersTarget, changed)).not.toBe(canonicalFromBody(body));
  });

  it("vacía no tiene parche", () => {
    expect(canonicalFromApi(tiersTarget, tierList([], null))).toBe(
      canonicalFromBody(tiersRequest([], "0.0")),
    );
  });

  it.each([
    ["sin respuesta", undefined],
    ["de otro modo", { ...tierList([]), mode: "PURE_FICTION" }],
    ["una lista sin el modo pedido", [{ ...tierList([]), mode: "PURE_FICTION" }]],
    ["sin entradas", { mode: "MOC", patch: null }],
    ["sin parche", { mode: "MOC", entries: [] }],
    ["con una entrada sin personaje", tierList([{ tier: "S", position: 1 }])],
    ["con un tier que no es texto", tierList([{ ...entry(1, "S", 1), tier: 3 }])],
    ["con una posición que no es número", tierList([{ ...entry(1, "S", 1), position: "1" }])],
  ])("es null %s", (_, raw) => {
    expect(canonicalFromApi(tiersTarget, raw)).toBeNull();
  });
});

describe("canonicalFromApi y canonicalFromBody: builds", () => {
  it("coinciden al leer el personaje y la respuesta del PUT, sin cabeza ni manos", () => {
    const expected = canonicalFromBody(buildsRequest);
    expect(canonicalFromApi(buildsTarget, { id: 1001, name: "M7", builds: apiBuilds() })).toBe(
      expected,
    );
    expect(canonicalFromApi(buildsTarget, apiBuilds())).toBe(expected);
  });

  it.each([
    ["la nota", { light_cones: [cone(23000, "S", 1, "Otra"), cone(21000, "A", 2)] }],
    ["la prioridad", { light_cones: [cone(23000, "A", 1, "Mejor"), cone(21000, "A", 2)] }],
    ["una prioridad desconocida", { relic_sets: [set(101, "C", 1)] }],
    ["el tipo de un ítem", { relic_sets: [], planars: [set(101, "S", 1), set(301, "B", 1)] }],
    ["el parche", { patch: null }],
    ["el orden de las principales", { main_stats: [mainStat("BODY", "CriticalDamageBase", "CriticalChanceBase"), mainStat("FOOT", "SpeedDelta")] }],
    ["una ranura desconocida", { main_stats: [...apiBuilds().main_stats, mainStat("WINGS", "X")] }],
  ])("cambian si cambia %s", (_, over) => {
    const canonical = canonicalFromApi(buildsTarget, apiBuilds(over));
    expect(canonical).not.toBeNull();
    expect(canonical).not.toBe(canonicalFromBody(buildsRequest));
  });

  it("el orden entre ítems de igual prioridad cuenta", () => {
    const request = (first: number, second: number): PublishRequest => ({
      target: buildsTarget,
      version: VERSION,
      body: {
        patch: "3.8",
        builds: [
          { kind: "light_cone", itemId: first, priority: "S", position: 1 },
          { kind: "light_cone", itemId: second, priority: "S", position: 2 },
        ],
        mainStats: {},
      },
    });
    expect(canonicalFromBody(request(1, 2))).not.toBe(canonicalFromBody(request(2, 1)));
  });

  it("vacía no tiene parche, aunque la API traiga las automáticas", () => {
    const empty = apiBuilds({
      light_cones: [],
      relic_sets: [],
      planars: [],
      main_stats: [mainStat("HEAD", "HPDelta")],
    });
    expect(canonicalFromApi(buildsTarget, empty)).toBe(
      canonicalFromBody({
        target: buildsTarget,
        version: VERSION,
        body: { patch: "0.0", builds: [], mainStats: {} },
      }),
    );
  });

  it.each([
    ["sin respuesta", null],
    ["un personaje sin builds", { id: 1001 }],
    ["builds nulo", { id: 1001, builds: null }],
    ["sin una lista", apiBuilds({ planars: undefined })],
    ["sin parche", apiBuilds({ patch: undefined })],
    ["con un cono sin id", apiBuilds({ light_cones: [{ priority: "S", position: 1, note: null }] })],
    ["con una nota que no es texto", apiBuilds({ light_cones: [{ ...cone(1, "S", 1), note: 3 }] })],
    ["sin main_stats", apiBuilds({ main_stats: undefined })],
    ["con una principal sin tipo", apiBuilds({ main_stats: [{ slot: "BODY", options: [{}] }] })],
  ])("es null %s", (_, raw) => {
    expect(canonicalFromApi(buildsTarget, raw)).toBeNull();
  });
});

describe("canonicalFromApi y canonicalFromBody: resumen", () => {
  it("coinciden al leer el personaje y la respuesta del PUT, sin la fecha", () => {
    const stored = { ...summary, updated_at: "2026-12-01T00:00:00.000Z" };
    const expected = canonicalFromBody(summaryRequest);
    expect(canonicalFromApi(summaryTarget, { id: 1001, summary: stored })).toBe(expected);
    expect(canonicalFromApi(summaryTarget, { summary: stored })).toBe(expected);
  });

  it.each([
    ["el orden de los pros", { ...summary, pros: ["Área", "Daño"] }],
    ["los contras", { ...summary, cons: [] }],
    ["el parche", { ...summary, patch: "3.9" }],
  ])("cambian si cambia %s", (_, changed) => {
    expect(canonicalFromApi(summaryTarget, { summary: changed })).not.toBe(
      canonicalFromBody(summaryRequest),
    );
  });

  it("sin resumen equivale a publicar listas vacías", () => {
    expect(canonicalFromApi(summaryTarget, { summary: null })).toBe(
      canonicalFromBody({
        target: summaryTarget,
        version: VERSION,
        body: { patch: "0.0", pros: [], cons: [] },
      }),
    );
  });

  it.each([
    ["sin respuesta", undefined],
    ["sin la clave summary", { id: 1001 }],
    ["con pros que no son lista", { summary: { ...summary, pros: "Daño" } }],
    ["con un contra que no es texto", { summary: { ...summary, cons: [1] } }],
    ["sin parche", { summary: { pros: [], cons: [] } }],
  ])("es null %s", (_, raw) => {
    expect(canonicalFromApi(summaryTarget, raw)).toBeNull();
  });
});

describe("contentVersion", () => {
  it("es el sha256 en hexadecimal", () => {
    expect(contentVersion("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
