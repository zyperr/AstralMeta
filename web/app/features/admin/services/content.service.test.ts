import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import { canonicalFromApi, contentVersion } from "../utils/content-version";
import { getMainStatOptions, loadEditableContent } from "./content.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();

const tierList = { mode: "MOC", patch: null, updatedAt: null, entries: [] };
const character = { id: 1001, name: "M7", summary: null, builds: { patch: null } };
const tiers = { kind: "tiers", mode: "moc" } as const;
const summary = { kind: "summary", characterId: 1001 } as const;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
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
