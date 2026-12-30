import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { GET } from "./route";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const VINCULO = "v".repeat(43);
const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=abc&client_id=x";

function start(provider: string, query = "", cookie?: string) {
  const request = new Request(`http://localhost:4000/api/auth/oauth/${provider}/start${query}`, {
    headers: { "x-real-ip": "203.0.113.7", ...(cookie && { cookie }) },
  });
  return GET(request, { params: Promise.resolve({ provider }) });
}

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call];
  return { url, init, headers: new Headers(init.headers), body: JSON.parse(String(init.body)) };
}

const apiStart = (url = GOOGLE_URL) => Response.json({ url, vinculo: VINCULO });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("WEB_PROXY_SECRET", "secreto");
  vi.stubEnv("CLIENT_IP_HEADER", "x-real-ip");
  vi.stubEnv("NODE_ENV", "development");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/auth/oauth/[provider]/start", () => {
  it("ingresar: pide el inicio a la API y redirige al proveedor con la cookie de vínculo Lax", async () => {
    fetchMock.mockResolvedValue(apiStart());

    const res = await start("google");

    const { url, init, headers, body } = sent();
    expect(`${init.method} ${url}`).toBe("POST http://api.test/auth/oauth/google/start");
    expect(body).toEqual({ modo: "ingresar" });
    expect(headers.has("cookie")).toBe(false);
    expect(headers.get("x-client-ip")).toBe("203.0.113.7");
    expect(headers.get("x-web-proxy-secret")).toBe("secreto");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(GOOGLE_URL);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.getSetCookie()).toEqual([
      `oauth_vinculo=${VINCULO}; Path=/api/auth/oauth; Max-Age=600; HttpOnly; SameSite=Lax`,
    ]);
  });

  it("en producción la cookie de vínculo es Secure", async () => {
    vi.stubEnv("NODE_ENV", "production");
    fetchMock.mockResolvedValue(
      apiStart("https://discord.com/oauth2/authorize?state=abc"),
    );

    const res = await start("discord");

    expect(res.headers.getSetCookie()).toEqual([
      `oauth_vinculo=${VINCULO}; Path=/api/auth/oauth; Max-Age=600; HttpOnly; SameSite=Lax; Secure`,
    ]);
  });

  it("vincular reenvía la sesión a la API", async () => {
    fetchMock.mockResolvedValue(apiStart());

    const res = await start("google", "?modo=vincular", "otra=1; access_token=aaa.bbb");

    const { headers, body } = sent();
    expect(body).toEqual({ modo: "vincular" });
    expect(headers.get("cookie")).toBe("access_token=aaa.bbb");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(GOOGLE_URL);
  });

  it("confirmar reenvía la sesión a la API (T6, R29)", async () => {
    fetchMock.mockResolvedValue(apiStart());

    const res = await start("google", "?modo=confirmar", "access_token=aaa.bbb");

    const { headers, body } = sent();
    expect(body).toEqual({ modo: "confirmar" });
    expect(headers.get("cookie")).toBe("access_token=aaa.bbb");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(GOOGLE_URL);
    expect(res.headers.getSetCookie()).toEqual([
      `oauth_vinculo=${VINCULO}; Path=/api/auth/oauth; Max-Age=600; HttpOnly; SameSite=Lax`,
    ]);
  });

  it("confirmar sin sesión va a /ingresar sin llamar a la API", async () => {
    const res = await start("google", "?modo=confirmar");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("/ingresar");
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("confirmar con la sesión vencida (401) va a /ingresar", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "No autenticado" }, { status: 401 }));

    const res = await start("google", "?modo=confirmar", "access_token=aaa.bbb");

    expect(res.headers.get("location")).toBe("/ingresar");
  });

  it("vincular sin confirmación reciente (403) vuelve a /cuenta con el código y sin cookie de vínculo (B-004)", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { message: "Confirmá que sos vos para hacer este cambio.", codigo: "reautenticacion_requerida" },
        { status: 403 },
      ),
    );

    const res = await start("google", "?modo=vincular", "access_token=aaa.bbb");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/cuenta?error=reautenticacion_requerida&proveedor=google");
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("vincular sin sesión va a /ingresar sin llamar a la API", async () => {
    const res = await start("google", "?modo=vincular");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/ingresar");
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("vincular con la sesión vencida (401) va a /ingresar", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "No autenticado" }, { status: 401 }));

    const res = await start("google", "?modo=vincular", "access_token=aaa.bbb");

    expect(res.headers.get("location")).toBe("/ingresar");
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("un proveedor desconocido responde 404 sin llamar a la API", async () => {
    const res = await start("github");

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un modo desconocido va a /ingresar?error=oauth_invalido sin llamar a la API", async () => {
    const res = await start("google", "?modo=borrar");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("/ingresar?error=oauth_invalido&proveedor=google");
  });

  it.each([
    [
      "el proveedor sin configurar",
      () =>
        Response.json(
          { message: "El ingreso con Google no está disponible.", codigo: "proveedor_no_disponible" },
          { status: 503 },
        ),
      "proveedor_no_disponible",
    ],
    [
      "un admin",
      () => Response.json({ message: "x", codigo: "admin_sin_oauth" }, { status: 403 }),
      "admin_sin_oauth",
    ],
    [
      "el límite de inicios",
      () => Response.json({ statusCode: 429, message: "x" }, { status: 429 }),
      "demasiados_intentos",
    ],
    ["un 500 sin código", () => new Response("<html>", { status: 500 }), "no_disponible"],
    ["una URL de otro sitio", () => apiStart("https://evil.test/?x=1"), "no_disponible"],
    ["un vínculo malformado", () => Response.json({ url: GOOGLE_URL, vinculo: "a;b" }), "no_disponible"],
    [
      "un código con caracteres raros",
      () => Response.json({ codigo: "<script>" }, { status: 400 }),
      "oauth_invalido",
    ],
  ])("con %s va a /ingresar con el error, sin cookie", async (_caso, respuesta, codigo) => {
    fetchMock.mockResolvedValue(respuesta());

    const res = await start("google");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`/ingresar?error=${codigo}&proveedor=google`);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("sin respuesta de la API va a /ingresar?error=no_disponible", async () => {
    fetchMock.mockRejectedValue(new Error("caída"));

    const res = await start("google");

    expect(res.headers.get("location")).toBe("/ingresar?error=no_disponible&proveedor=google");
  });
});
