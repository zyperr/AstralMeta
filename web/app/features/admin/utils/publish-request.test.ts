import { describe, expect, it } from "vitest";
import { parsePublishRequest } from "./publish-request";

const VERSION = "a".repeat(64);

const tiers = (body: unknown, target: unknown = { kind: "tiers", mode: "moc" }) => ({
  target,
  version: VERSION,
  body,
});
const builds = (body: Record<string, unknown>) => ({
  target: { kind: "builds", characterId: 1001 },
  version: VERSION,
  body: { patch: "3.8", builds: [], mainStats: {}, ...body },
});
const summary = (body: Record<string, unknown>) => ({
  target: { kind: "summary", characterId: 1001 },
  version: VERSION,
  body: { patch: "3.8", pros: [], cons: [], ...body },
});

const tierEntry = { characterId: 1, tier: "SS", position: 1 };
const buildEntry = { kind: "light_cone", itemId: 23000, priority: "S", position: 1 };

function messages(input: unknown): string[] {
  const result = parsePublishRequest(input);
  if (result.ok) throw new Error("se esperaba un pedido inválido");
  expect(result.messages.length).toBeGreaterThan(0);
  return result.messages;
}

function body(input: unknown): unknown {
  const result = parsePublishRequest(input);
  if (!result.ok) throw new Error(result.messages.join("; "));
  return result.request.body;
}

const BAD_REQUEST = "La publicación no es válida. Recarga el editor e inténtalo de nuevo.";
const BAD_PATCH = "El parche es obligatorio y debe tener el formato 3.8.";

describe("parsePublishRequest: destino y versión", () => {
  it.each([undefined, null, "x", 3, [], {}])("rechaza %j", (input) => {
    expect(messages(input)).toEqual([BAD_REQUEST]);
  });

  it.each([
    ["sin destino", undefined],
    ["con un tipo desconocido", { kind: "users" }],
    ["con un modo desconocido", { kind: "tiers", mode: "MOC" }],
    ["sin modo", { kind: "tiers" }],
    ["con id cero", { kind: "builds", characterId: 0 }],
    ["con id decimal", { kind: "summary", characterId: 1.5 }],
    ["con id de texto", { kind: "summary", characterId: "1/../2" }],
    ["con id mayor que int4", { kind: "builds", characterId: 2147483648 }],
  ])("rechaza %s", (_, target) => {
    expect(messages({ target, version: VERSION, body: { patch: "3.8", entries: [] } })).toEqual([
      BAD_REQUEST,
    ]);
  });

  it("acepta el id máximo", () => {
    const input = {
      target: { kind: "summary", characterId: 2147483647 },
      version: VERSION,
      body: { patch: "3.8", pros: [], cons: [] },
    };
    expect(parsePublishRequest(input).ok).toBe(true);
  });

  it.each([undefined, "", "a".repeat(63), "a".repeat(65), "G".repeat(64), 1])(
    "rechaza la versión %j",
    (version) => {
      expect(messages({ ...summary({}), version })).toEqual([BAD_REQUEST]);
    },
  );

  it.each([undefined, null, "x", []])("rechaza el cuerpo %j", (value) => {
    expect(messages(tiers(value))).toEqual([BAD_REQUEST]);
  });

  it("reconstruye el pedido solo con los campos conocidos", () => {
    const result = parsePublishRequest({
      target: { kind: "tiers", mode: "pure-fiction", extra: 1 },
      version: VERSION,
      body: { patch: "3.8", entries: [{ ...tierEntry, name: "x" }], mode: "MOC" },
      extra: true,
    });
    expect(result).toStrictEqual({
      ok: true,
      request: {
        target: { kind: "tiers", mode: "pure-fiction" },
        version: VERSION,
        body: { patch: "3.8", entries: [tierEntry] },
      },
    });
  });
});

describe("parsePublishRequest: parche", () => {
  it.each(["3.8", "3.10", "1234567.89"])("acepta %s", (patch) => {
    expect(body(summary({ patch, pros: ["a"] }))).toMatchObject({ patch });
  });

  it.each([undefined, 3.8, "", "3", "v3.8", "3.8.1", " 3.8", "12345678.90"])(
    "con contenido rechaza %j",
    (patch) => {
      expect(messages(summary({ patch, pros: ["a"] }))).toEqual([BAD_PATCH]);
      expect(messages(tiers({ patch, entries: [tierEntry] }))).toEqual([BAD_PATCH]);
      expect(messages(builds({ patch, builds: [buildEntry] }))).toEqual([BAD_PATCH]);
    },
  );

  it.each([
    ["tiers", tiers({ patch: "", entries: [] })],
    ["builds", builds({ patch: "" })],
    ["resumen", summary({ patch: undefined })],
  ])("al vaciar %s sin parche válido manda 0.0", (_, input) => {
    expect(body(input)).toMatchObject({ patch: "0.0" });
  });

  it("al vaciar conserva un parche válido", () => {
    expect(body(summary({ patch: "3.8" }))).toMatchObject({ patch: "3.8" });
  });

  it("con solo estadísticas principales no está vacío", () => {
    expect(messages(builds({ patch: "", mainStats: { BODY: ["x"] } }))).toEqual([BAD_PATCH]);
  });
});

describe("parsePublishRequest: tiers", () => {
  const BAD = "La tier list tiene datos que no son válidos.";

  it.each(["SS", "S", "A", "B", "C"])("acepta el tier %s", (tier) => {
    expect(parsePublishRequest(tiers({ patch: "3.8", entries: [{ ...tierEntry, tier }] })).ok).toBe(
      true,
    );
  });

  it.each([
    ["que no son lista", "x"],
    ["con un elemento que no es objeto", [null]],
    ["con tier desconocido", [{ ...tierEntry, tier: "D" }]],
    ["con characterId de texto", [{ ...tierEntry, characterId: "1" }]],
    ["con characterId cero", [{ ...tierEntry, characterId: 0 }]],
    ["sin posición", [{ characterId: 1, tier: "S" }]],
    ["con posición decimal", [{ ...tierEntry, position: 1.5 }]],
  ])("rechaza entradas %s", (_, entries) => {
    expect(messages(tiers({ patch: "3.8", entries }))).toEqual([BAD]);
  });

  it("admite 300 entradas y rechaza 301", () => {
    const list = (length: number) => Array.from({ length }, () => tierEntry);
    expect(parsePublishRequest(tiers({ patch: "3.8", entries: list(300) })).ok).toBe(true);
    expect(messages(tiers({ patch: "3.8", entries: list(301) }))).toEqual([
      "La tier list admite como máximo 300 personajes.",
    ]);
  });
});

describe("parsePublishRequest: builds", () => {
  const BAD_BUILD = "Hay recomendaciones que no son válidas.";
  const BAD_STATS = "Las estadísticas principales no son válidas.";

  it("recorta las notas y omite las vacías", () => {
    expect(
      body(
        builds({
          builds: [
            { ...buildEntry, note: "  Mejor  " },
            { ...buildEntry, itemId: 2, note: "   " },
            { ...buildEntry, itemId: 3, kind: "planar", priority: "B" },
          ],
          mainStats: { BODY: ["x"], FOOT: [] },
        }),
      ),
    ).toStrictEqual({
      patch: "3.8",
      builds: [
        { ...buildEntry, note: "Mejor" },
        { ...buildEntry, itemId: 2 },
        { ...buildEntry, itemId: 3, kind: "planar", priority: "B" },
      ],
      mainStats: { BODY: ["x"] },
    });
  });

  it.each([
    ["que no son lista", {}],
    ["con un elemento que no es objeto", [1]],
    ["con tipo desconocido", [{ ...buildEntry, kind: "relic" }]],
    ["con prioridad desconocida", [{ ...buildEntry, priority: "C" }]],
    ["con itemId decimal", [{ ...buildEntry, itemId: 1.2 }]],
    ["con posición cero", [{ ...buildEntry, position: 0 }]],
    ["con nota que no es texto", [{ ...buildEntry, note: 3 }]],
  ])("rechaza recomendaciones %s", (_, list) => {
    expect(messages(builds({ builds: list }))).toEqual([BAD_BUILD]);
  });

  it("admite 30 recomendaciones y rechaza 31", () => {
    const list = (length: number) => Array.from({ length }, () => buildEntry);
    expect(parsePublishRequest(builds({ builds: list(30) })).ok).toBe(true);
    expect(messages(builds({ builds: list(31) }))).toEqual([
      "Las builds admiten como máximo 30 recomendaciones.",
    ]);
  });

  it("trata una ranura sin definir como sin elegir", () => {
    expect(body(builds({ mainStats: { BODY: undefined } }))).toMatchObject({ mainStats: {} });
  });

  it.each([
    ["ausentes", undefined],
    ["en una lista", []],
    ["con una ranura desconocida", { HEAD: ["x"] }],
    ["sin lista en la ranura", { BODY: "x" }],
    ["con un valor que no es texto", { BODY: [1] }],
    ["con un valor vacío", { BODY: [""] }],
  ])("rechaza principales %s", (_, mainStats) => {
    expect(messages(builds({ mainStats }))).toEqual([BAD_STATS]);
  });

  it("admite 3 estadísticas por ranura y rechaza 4", () => {
    const stats = (values: string[]) => builds({ builds: [buildEntry], mainStats: { NECK: values } });
    expect(parsePublishRequest(stats(["a", "b", "c"])).ok).toBe(true);
    expect(messages(stats(["a", "b", "c", "d"]))).toEqual([
      "Cada ranura admite como máximo 3 estadísticas principales.",
    ]);
  });
});

describe("parsePublishRequest: resumen", () => {
  const BAD = "Los pros y los contras deben ser textos.";
  const TOO_MANY = "El resumen admite como máximo 4 pros y 4 contras.";

  it("recorta los espacios y deja que la API rechace los vacíos", () => {
    expect(body(summary({ pros: ["  Daño  ", "   "], cons: [" Frágil"] }))).toStrictEqual({
      patch: "3.8",
      pros: ["Daño", ""],
      cons: ["Frágil"],
    });
  });

  it.each([
    ["pros que no son lista", { pros: "Daño" }],
    ["contras ausentes", { cons: undefined }],
    ["un pro que no es texto", { pros: [1] }],
  ])("rechaza %s", (_, over) => {
    expect(messages(summary(over))).toEqual([BAD]);
  });

  it.each(["pros", "cons"])("admite 4 %s y rechaza 5", (field) => {
    expect(parsePublishRequest(summary({ [field]: ["a", "b", "c", "d"] })).ok).toBe(true);
    expect(messages(summary({ [field]: ["a", "b", "c", "d", "e"] }))).toEqual([TOO_MANY]);
  });
});

describe("sentVersions", () => {
  const input = { target: { kind: "summary", characterId: 1 }, version: "a".repeat(64), body: { patch: "3.8", pros: ["a"], cons: [] } };

  it("acepta hasta 5 versiones y es opcional", () => {
    const sentVersions = Array.from({ length: 5 }, () => "b".repeat(64));
    const parsed = parsePublishRequest({ ...input, sentVersions });
    expect(parsed.ok && parsed.request.sentVersions).toEqual(sentVersions);
    const without = parsePublishRequest(input);
    expect(without.ok && "sentVersions" in without.request).toBe(false);
  });

  it.each([["b".repeat(64)], [["corta"]], [[1]], [Array.from({ length: 6 }, () => "b".repeat(64))]])(
    "rechaza %j",
    (sentVersions) => {
      expect(parsePublishRequest({ ...input, sentVersions }).ok).toBe(false);
    },
  );
});
