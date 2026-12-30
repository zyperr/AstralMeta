import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { GET } from "./route";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const me = {
  id: "1",
  email: "zyper@correo.com",
  role: "user",
  username: "zyper",
  borradoProgramadoPara: null,
};

const get = (cookie?: string) =>
  GET(new Request("http://localhost:4000/api/auth/session", { headers: cookie ? { cookie } : {} }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("GET /api/auth/session (encabezado)", () => {
  it("devuelve el usuario sin id y sin caché", async () => {
    fetchMock.mockResolvedValue(Response.json(me));

    const res = await get("access_token=aaa.bbb");

    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      usuario: { email: "zyper@correo.com", role: "user", username: "zyper", borradoProgramadoPara: null },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(`${init.method} ${url}`).toBe("GET http://api.test/auth/me");
    expect(new Headers(init.headers).get("cookie")).toBe("access_token=aaa.bbb");
  });

  it.each([
    ["sin cookie", undefined],
    ["con una cookie mal formada", "access_token=a%3Bb"],
  ])("%s es anónimo sin llamar a la API", async (_caso, cookie) => {
    const res = await get(cookie);
    expect(await res.json()).toEqual({ usuario: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("con 401 es anónimo", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    expect(await (await get("access_token=aaa.bbb")).json()).toEqual({ usuario: null });
  });

  it.each([
    ["503", () => Promise.resolve(new Response(null, { status: 503 }))],
    ["la red caída", () => Promise.reject(new TypeError("fetch failed"))],
  ])("con %s avisa que no se pudo comprobar", async (_caso, respond) => {
    fetchMock.mockImplementation(respond);
    expect(await (await get("access_token=aaa.bbb")).json()).toEqual({ usuario: null, disponible: false });
  });
});
