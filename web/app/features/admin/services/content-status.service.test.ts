import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));
vi.mock("../../../core/services/session.service", () => ({ getSessionToken: vi.fn() }));

import { getSessionToken } from "../../../core/services/session.service";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import { getContentStatus } from "./content-status.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();

const status = {
  tiers: ["MOC", "PURE_FICTION", "APOCALYPTIC_SHADOW"].map((mode) => ({
    mode,
    patch: null,
    updatedAt: null,
    counts: { SS: 0, S: 0, A: 0, B: 0, C: 0 },
  })),
  characters: [],
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.mocked(getSessionToken).mockResolvedValue("aaa.bbb");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("getContentStatus", () => {
  it("lee con la sesión y sin caché, y devuelve el modelo", async () => {
    fetchMock.mockResolvedValue(Response.json(status));

    const result = await getContentStatus();

    expect(result.tiers.map((item) => item.summary)).toEqual(Array(3).fill("Sin publicar"));
    expect(result.characters).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/admin/content-status");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init).not.toHaveProperty("next");
    expect(new Headers(init.headers).get("cookie")).toBe("access_token=aaa.bbb");
  });

  it("sin token redirige al login sin llamar a la API", async () => {
    vi.mocked(getSessionToken).mockResolvedValue(null);
    await expect(getContentStatus()).rejects.toThrow("REDIRECT /admin/login");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, "/admin/login"],
    [403, "/admin/denegado"],
  ])("con un %i redirige a %s", async (code, path) => {
    fetchMock.mockResolvedValue(new Response(null, { status: code }));
    await expect(getContentStatus()).rejects.toThrow(`REDIRECT ${path}`);
  });

  it.each([
    ["sin respuesta", async () => Promise.reject(new TypeError("fetch failed"))],
    ["con un 500", async () => new Response(null, { status: 500 })],
    ["con un 404", async () => new Response(null, { status: 404 })],
    ["con algo que no es JSON", async () => new Response("<html>")],
    ["con otra estructura", async () => Response.json({ tiers: [] })],
  ])("%s lanza ServiceUnavailableError", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    const error = await getContentStatus().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ServiceUnavailableError);
    expect((error as Error).message).toBe("No se pudo cargar el estado del contenido.");
  });
});
