import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { privateFetch } from "./private-api.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("privateFetch", () => {
  it("envía un PUT con JSON y cookie, sin caché, sin redirecciones y con límite de tiempo", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    const res = await privateFetch("tiers/MOC", { method: "PUT", token: "aaa", body: { a: 1 } });

    expect(res?.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/tiers/MOC");
    expect(init.method).toBe("PUT");
    expect(new Headers(init.headers).get("cookie")).toBe("access_token=aaa");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(init.body).toBe('{"a":1}');
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(init).not.toHaveProperty("next");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout.mock.calls).toEqual([[10_000]]);
  });

  it("un GET sin token no envía cookie ni cuerpo", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    await privateFetch("tiers?mode=MOC", { method: "GET" });

    const [, init] = fetchMock.mock.calls[0];
    expect(new Headers(init.headers).has("cookie")).toBe(false);
    expect(init.body).toBeUndefined();
  });

  it("sin respuesta devuelve null y solo registra la ruta", async () => {
    fetchMock.mockRejectedValue(new Error("fallo con tok-secreto"));

    expect(await privateFetch("tiers/MOC", { method: "PUT", token: "tok-secreto" })).toBeNull();
    expect(vi.mocked(console.error).mock.calls).toEqual([
      ["No se pudo contactar la API: tiers/MOC"],
    ]);
  });
});
