import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { GET } from "./route";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

const get = (query: string) =>
  GET(
    new Request(`http://localhost:4000/api/auth/username-available${query}`, {
      headers: { "x-real-ip": "203.0.113.7", cookie: "access_token=aaa.bbb" },
    }),
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("WEB_PROXY_SECRET", "secreto");
  vi.stubEnv("CLIENT_IP_HEADER", "x-real-ip");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/auth/username-available (R11)", () => {
  it("consulta la API con la IP del visitante y sin la sesión", async () => {
    fetchMock.mockResolvedValue(Response.json({ disponible: true }));

    const res = await get("?u=nadia_ice");

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ disponible: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(`${init.method} ${url}`).toBe("GET http://api.test/auth/username-available?u=nadia_ice");
    const headers = new Headers(init.headers);
    expect(headers.get("x-client-ip")).toBe("203.0.113.7");
    expect(headers.has("cookie")).toBe(false);
  });

  it("pasa el motivo y el estado de un 429 con su Retry-After", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Demasiados intentos." }, { status: 429, headers: { "retry-after": "20" } }),
    );
    const res = await get("?u=nadia");
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("20");
    expect(await res.json()).toEqual({ message: "Demasiados intentos." });
  });

  it.each([
    ["sin u", ""],
    ["con u vacío", "?u="],
    ["con u enorme", `?u=${"a".repeat(65)}`],
  ])("%s responde 400 sin llamar a la API", async (_caso, query) => {
    const res = await get(query);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sin respuesta de la API responde 503", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect((await get("?u=nadia")).status).toBe(503);
  });
});
