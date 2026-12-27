import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { cookies } from "next/headers";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import { canonicalFromApi, contentVersion } from "../utils/content-version";
import { getBuildCatalog, getMainStatOptions, loadEditableContent } from "./content.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();

const tierList = { mode: "MOC", patch: null, updatedAt: null, entries: [] };
const character = { id: 1001, name: "M7", summary: null, builds: { patch: null } };
const tiers = { kind: "tiers", mode: "moc" } as const;
const summary = { kind: "summary", characterId: 1001 } as const;
const builds = { kind: "builds", characterId: 1001 } as const;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(cookies).mockResolvedValue({
    get: () => ({ name: "access_token", value: "secreto.token" }),
  } as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function expectPublicGet(url: string) {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [sent, init] = fetchMock.mock.calls[0];
  expect(sent).toBe(url);
  expect(init.method).toBe("GET");
  expect(init.cache).toBe("no-store");
  expect(init).not.toHaveProperty("next");
  expect(new Headers(init.headers).has("cookie")).toBe(false);
}

describe("loadEditableContent", () => {
  it("en tiers devuelve el objeto del modo y su versión, leídos sin caché", async () => {
    fetchMock.mockResolvedValue(Response.json([tierList]));

    expect(await loadEditableContent(tiers)).toEqual({
      raw: tierList,
      version: contentVersion(canonicalFromApi(tiers, tierList)!),
    });
    expectPublicGet("http://api.test/tiers?mode=MOC");
  });

  it("en resumen devuelve el personaje completo, sin filtrar", async () => {
    fetchMock.mockResolvedValue(Response.json(character));

    expect(await loadEditableContent(summary)).toEqual({
      raw: character,
      version: contentVersion(canonicalFromApi(summary, character)!),
    });
    expectPublicGet("http://api.test/characters/1001");
  });

  it("en builds lee la ruta del panel con la sesión y conserva los avisos", async () => {
    const body = {
      patch: null,
      light_cones: [],
      relic_sets: [],
      planars: [],
      main_stats: [],
      issues: ["Hay estadísticas principales guardadas sin builds"],
    };
    fetchMock.mockResolvedValue(Response.json(body));

    expect(await loadEditableContent(builds)).toEqual({
      raw: body,
      version: contentVersion(canonicalFromApi(builds, body)!),
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/admin/characters/1001/builds");
    expect(init.cache).toBe("no-store");
    expect(new Headers(init.headers).get("cookie")).toBe("access_token=secreto.token");
  });

  it("devuelve null si la API responde 404", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "No encontrado" }, { status: 404 }));
    expect(await loadEditableContent(summary)).toBeNull();
  });

  it.each([
    ["sin respuesta", async () => Promise.reject(new TypeError("fetch failed"))],
    ["con un 500", async () => new Response(null, { status: 500 })],
    ["con un 400", async () => Response.json({ message: "mal" }, { status: 400 })],
    ["con algo que no es JSON", async () => new Response("<html>")],
    ["con otra estructura", async () => Response.json({ id: 1001 })],
  ])("%s lanza ServiceUnavailableError", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    await expect(loadEditableContent(summary)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it("en tiers una respuesta que no es lista no se reconoce", async () => {
    fetchMock.mockResolvedValue(Response.json(tierList));
    await expect(loadEditableContent(tiers)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});

describe("getMainStatOptions", () => {
  const options = [{ slot: "BODY", options: [{ property: "x", name: "PV", is_percent: true }] }];

  it("lee las opciones sin caché", async () => {
    fetchMock.mockResolvedValue(Response.json(options));
    expect(await getMainStatOptions()).toEqual(options);
    expectPublicGet("http://api.test/builds/main-stat-options");
  });

  it.each([
    ["sin respuesta", async () => Promise.reject(new TypeError("fetch failed"))],
    ["con un 404", async () => new Response(null, { status: 404 })],
    ["con una ranura desconocida", async () => Response.json([{ slot: "WINGS", options: [] }])],
  ])("%s lanza ServiceUnavailableError", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    await expect(getMainStatOptions()).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});

describe("getBuildCatalog", () => {
  const cones = { data: [{ id: 1, name: "Cono", icon: "a", path: "Rogue" }] };
  const sets = {
    data: [
      { id: 102, name: "Set", icon: "b", is_planar: false },
      { id: 306, name: "Ornamento", icon: "c", is_planar: true },
    ],
  };
  const respond = (conesBody: unknown, setsBody: unknown) =>
    fetchMock.mockImplementation(async (url) =>
      Response.json(url.includes("light-cones") ? conesBody : setsBody),
    );

  it("reúne conos, sets y ornamentos, sin caché", async () => {
    respond(cones, sets);
    expect(await getBuildCatalog()).toEqual({
      light_cone: [{ id: 1, name: "Cono", icon: "a", path: "hunt" }],
      relic_set: [{ id: 102, name: "Set", icon: "b", path: null }],
      planar: [{ id: 306, name: "Ornamento", icon: "c", path: null }],
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://api.test/light-cones?limit=500",
      "http://api.test/relics/sets?limit=500",
    ]);
    expect(fetchMock.mock.calls.every(([, init]) => init.cache === "no-store")).toBe(true);
  });

  it("lanza ServiceUnavailableError si algo no se reconoce", async () => {
    respond(cones, { data: [{ id: 102 }] });
    await expect(getBuildCatalog()).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});
