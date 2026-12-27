import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), updateTag: vi.fn() }));

import { revalidateTag, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { PublishRequest, PublishTarget } from "../interfaces/publish.interface";
import { canonicalFromApi, contentVersion } from "../utils/content-version";
import { publishContent } from "./publish.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();
const admin = { id: "1", email: "ana@example.com", role: "admin" };

type Respond = () => Response | Promise<Response>;
const json = (body: unknown, status = 200): Respond => () => Response.json(body, { status });
const status = (code: number): Respond => () => new Response(null, { status: code });
const down: Respond = () => Promise.reject(new TypeError("fallo con secreto.token"));

/** Respuestas de la API por método; auth/me aparte. */
function api(responses: { me?: Respond; get?: Respond; put?: Respond }) {
  fetchMock.mockImplementation(async (url, init) => {
    const respond = url.endsWith("auth/me")
      ? (responses.me ?? json(admin))
      : init.method === "PUT"
        ? responses.put
        : responses.get;
    if (!respond) throw new Error(`llamada inesperada: ${init.method} ${url}`);
    return respond();
  });
}

const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url}`);

function withCookie(value?: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: () => (value === undefined ? undefined : { name: "access_token", value }),
  } as never);
}

const versionOf = (target: PublishTarget, raw: unknown) =>
  contentVersion(canonicalFromApi(target, raw)!);

const tiersTarget = { kind: "tiers", mode: "pure-fiction" } as const;
const buildsTarget = { kind: "builds", characterId: 1001 } as const;
const summaryTarget = { kind: "summary", characterId: 1001 } as const;

const tierList = (ids: number[], patch: string | null) => ({
  mode: "PURE_FICTION",
  patch,
  updatedAt: null,
  entries: ids.map((id, index) => ({ tier: "S", position: index + 1, character: { id } })),
});
const builds = (coneIds: number[], patch: string | null) => ({
  patch,
  light_cones: coneIds.map((id, index) => ({
    priority: "S",
    position: index + 1,
    note: null,
    light_cone: { id },
  })),
  relic_sets: [],
  planars: [],
  main_stats: [],
});
const summary = (pros: string[]) => ({ pros, cons: [], patch: "3.8" });
const stored = { id: 1001, summary: summary(["Antes"]), builds: builds([1], "3.7") };

/** Un caso por tipo de contenido: lo guardado, el pedido y lo que responde el PUT. */
const CASES: {
  name: string;
  get: unknown;
  request: PublishRequest;
  saved: unknown;
  /** Lo que devuelve la relectura cuando ya está guardado. */
  after: unknown;
  path: string;
  tag: string;
  target: PublishTarget;
}[] = [
  {
    name: "tiers",
    target: tiersTarget,
    get: [tierList([1], "3.7")],
    request: {
      target: tiersTarget,
      version: versionOf(tiersTarget, tierList([1], "3.7")),
      body: { patch: "3.8", entries: [{ characterId: 2, tier: "S", position: 1 }] },
    },
    saved: tierList([2], "3.8"),
    after: [tierList([2], "3.8")],
    path: "tiers/PURE_FICTION",
    tag: "tiers",
  },
  {
    name: "builds",
    target: buildsTarget,
    get: { ...builds([1], "3.7"), issues: [] },
    request: {
      target: buildsTarget,
      version: versionOf(buildsTarget, builds([1], "3.7")),
      body: {
        patch: "3.8",
        builds: [{ kind: "light_cone", itemId: 2, priority: "S", position: 1 }],
        mainStats: {},
      },
    },
    saved: builds([2], "3.8"),
    after: { ...builds([2], "3.8"), issues: [] },
    path: "characters/1001/builds",
    tag: "characters",
  },
  {
    name: "resumen",
    target: summaryTarget,
    get: stored,
    request: {
      target: summaryTarget,
      version: versionOf(summaryTarget, stored),
      body: summary(["Después"]),
    },
    saved: { summary: { ...summary(["Después"]), updated_at: "2026-12-26T00:00:00.000Z" } },
    after: { ...stored, summary: summary(["Después"]) },
    path: "characters/1001/summary",
    tag: "characters",
  },
];

const [tiersCase, , summaryCase] = CASES;
const { request } = summaryCase;
/** La versión de lo que envía `request`. */
const sentVersion = versionOf(summaryTarget, summaryCase.saved);

beforeEach(() => {
  fetchMock.mockReset();
  vi.mocked(updateTag).mockReset();
  vi.mocked(revalidateTag).mockReset();
  vi.mocked(redirect).mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  withCookie("secreto.token");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("publishContent: builds", () => {
  const { request: buildsRequest } = CASES[1];

  it("relee por la ruta del panel con la sesión", async () => {
    api({ get: json({ ...builds([1], "3.7"), issues: [] }), put: json(builds([2], "3.8")) });
    expect((await publishContent(buildsRequest)).status).toBe("published");
    expect(calls()).toEqual([
      "GET http://api.test/auth/me",
      "GET http://api.test/admin/characters/1001/builds",
      "PUT http://api.test/characters/1001/builds",
    ]);
  });

  it("no publica si la API informa datos guardados que omitió", async () => {
    // La lectura coincide con la que abrió el editor, pero publicar borraría lo omitido.
    api({ get: json({ ...builds([1], "3.7"), issues: ["Torso: dato no válido"] }) });
    expect(await publishContent(buildsRequest)).toEqual({
      status: "invalid",
      messages: ["Torso: dato no válido"],
    });
    expect(calls().some((call) => call.startsWith("PUT"))).toBe(false);
  });
});

describe("publishContent: sesión", () => {
  it("sin cookie no llama a la API", async () => {
    withCookie(undefined);
    api({});
    expect(await publishContent(request)).toEqual({ status: "expired" });
    expect(calls()).toEqual([]);
  });

  it.each([
    ["sesión vencida", status(401), "expired"],
    ["rol user", json({ ...admin, role: "user" }), "forbidden"],
    ["API caída", down, "unavailable"],
    ["error al comprobarla", status(503), "unavailable"],
  ])("con %s no lee ni envía nada", async (_, me, expected) => {
    api({ me });
    expect(await publishContent(request)).toEqual({ status: expected });
    expect(calls()).toEqual(["GET http://api.test/auth/me"]);
    expect(updateTag).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("comprueba la sesión antes de validar el pedido", async () => {
    api({ me: status(401) });
    expect(await publishContent({ basura: true })).toEqual({ status: "expired" });
  });
});

describe("publishContent: antes de enviar", () => {
  it("con un pedido no válido no lee ni envía", async () => {
    api({});
    const result = await publishContent({ ...request, version: "x" });
    expect(result).toMatchObject({ status: "invalid" });
    expect(calls()).toEqual(["GET http://api.test/auth/me"]);
  });

  it("con 404 al releer devuelve el mensaje de la API", async () => {
    api({ get: json({ statusCode: 404, message: "Personaje no encontrado" }, 404) });
    expect(await publishContent(request)).toEqual({
      status: "invalid",
      messages: ["Personaje no encontrado"],
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["sin respuesta", down],
    ["con un 500", status(500)],
    ["con otra estructura", json({ id: 1001 })],
  ])("si releer falla %s no se envía", async (_, get) => {
    api({ get });
    expect(await publishContent(request)).toEqual({ status: "unavailable" });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each(CASES)("si en $name ya está lo pedido no envía y da por publicado", async (item) => {
    api({ get: json(item.after) });

    expect(await publishContent(item.request)).toEqual({
      status: "published",
      version: versionOf(item.target, item.saved),
    });
    expect(vi.mocked(updateTag).mock.calls).toEqual([[item.tag]]);
  });

  it("si cambió desde que se abrió devuelve conflicto sin enviar", async () => {
    api({ get: json({ ...stored, summary: summary(["De otra pestaña"]) }) });
    expect(await publishContent(request)).toEqual({ status: "conflict" });
    expect(calls()).not.toContain("PUT http://api.test/characters/1001/summary");
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("publishContent: envío", () => {
  it.each(CASES)("publica $name con la sesión e invalida su caché", async (item) => {
    api({ get: json(item.get), put: json(item.saved) });

    expect(await publishContent(item.request)).toEqual({
      status: "published",
      version: versionOf(item.target, item.saved),
    });
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe(`http://api.test/${item.path}`);
    expect(init.method).toBe("PUT");
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(new Headers(init.headers).get("cookie")).toBe("access_token=secreto.token");
    expect(JSON.parse(String(init.body))).toEqual(item.request.body);
    expect(vi.mocked(updateTag).mock.calls).toEqual([[item.tag]]);
  });

  it("la versión sale de la respuesta, aunque difiera de lo enviado", async () => {
    const saved = tierList([2, 3], "3.8");
    api({ get: json(tiersCase.get), put: json(saved) });
    expect(await publishContent(tiersCase.request)).toEqual({
      status: "published",
      version: versionOf(tiersTarget, saved),
    });
  });

  it.each([
    ["no es JSON", () => new Response("<html>")],
    ["tiene otra estructura", json({ ok: true })],
  ])("si la respuesta %s usa la versión de lo enviado", async (_, put) => {
    api({ get: json(summaryCase.get), put });
    expect(await publishContent(request)).toEqual({
      status: "published",
      version: versionOf(summaryTarget, summaryCase.saved),
    });
  });

  it.each([
    [401, "expired"],
    [403, "forbidden"],
  ])("con %i devuelve %s", async (code, expected) => {
    api({ get: json(summaryCase.get), put: status(code) });
    expect(await publishContent(request)).toEqual({ status: expected });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["una lista", 400, ["pros admite como máximo 4 elementos", "otro"], undefined],
    ["un texto", 404, "Personaje no encontrado", ["Personaje no encontrado"]],
  ])("un 4xx con %s de mensajes es inválido", async (_, code, message, expected) => {
    api({ get: json(summaryCase.get), put: json({ message }, code) });
    expect(await publishContent(request)).toEqual({
      status: "invalid",
      messages: expected ?? message,
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["se corta o vence", down],
    ["responde 500", status(500)],
    ["responde 502", status(502)],
  ])("si el PUT %s no se sabe si se guardó", async (_, put) => {
    api({ get: json(summaryCase.get), put });
    expect(await publishContent(request)).toEqual({ status: "uncertain", version: sentVersion });
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([["characters", "max"]]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("tras un resultado incierto que sí guardó, publicar más cambios no da un conflicto falso", async () => {
    const next: PublishRequest = {
      target: summaryTarget,
      version: request.version,
      body: summary(["Después", "Otro"]),
    };
    const saved = { summary: summary(["Después", "Otro"]) };
    api({ get: json(summaryCase.after), put: json(saved) });

    expect(await publishContent({ ...next, sentVersions: [sentVersion] })).toEqual({
      status: "published",
      version: versionOf(summaryTarget, saved),
    });
  });

  it("si lo guardado no es de este editor, sigue siendo un conflicto", async () => {
    const next: PublishRequest = {
      target: summaryTarget,
      version: request.version,
      body: summary(["Después", "Otro"]),
    };
    api({ get: json({ ...stored, summary: summary(["De otra persona"]) }) });
    expect(await publishContent({ ...next, sentVersions: [sentVersion] })).toEqual({ status: "conflict" });
    expect(calls().some((call) => call.startsWith("PUT"))).toBe(false);
  });

  it("reintentar tras un resultado incierto que sí guardó da publicado sin otro PUT", async () => {
    api({ get: json(summaryCase.get), put: down });
    expect(await publishContent(request)).toEqual({ status: "uncertain", version: sentVersion });
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([["characters", "max"]]);
    expect(updateTag).not.toHaveBeenCalled();

    fetchMock.mockClear();
    api({ get: json(summaryCase.after) });
    expect(await publishContent(request)).toEqual({
      status: "published",
      version: versionOf(summaryTarget, summaryCase.saved),
    });
    expect(calls()).toHaveLength(2);
  });

  it("no registra la sesión, el cuerpo ni el error", async () => {
    api({ get: json(summaryCase.get), put: down });
    await publishContent(request);

    expect(vi.mocked(console.error).mock.calls).toEqual([
      ["No se pudo contactar la API: characters/1001/summary"],
    ]);
    expect(console.log).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });
});
