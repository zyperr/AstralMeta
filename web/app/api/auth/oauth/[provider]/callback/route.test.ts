import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { GET } from "./route";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const VINCULO = "v".repeat(43);
const PENDIENTE = "p".repeat(43);
const BORRAR_VINCULO = "oauth_vinculo=; Path=/api/auth/oauth; Max-Age=0; HttpOnly; SameSite=Lax";

function callback(provider: string, query: string, cookie: string | null = `oauth_vinculo=${VINCULO}`) {
  const request = new Request(`http://localhost:4000/api/auth/oauth/${provider}/callback${query}`, {
    headers: { "x-real-ip": "203.0.113.7", ...(cookie && { cookie }) },
  });
  return GET(request, { params: Promise.resolve({ provider }) });
}

/** Destino de la página mínima que navega del lado del cliente. */
async function destino(res: Response) {
  const html = await res.text();
  const meta = /<meta http-equiv="refresh" content="0;url=([^"]+)">/.exec(html)?.[1];
  const link = /<a href="([^"]+)">/.exec(html)?.[1];
  expect(meta).toBe(link);
  // El destino va escapado en el HTML.
  return meta?.replace(/&amp;/g, "&");
}

function apiResponse(body: unknown, status = 200, setCookie?: string) {
  const headers = new Headers();
  if (setCookie) headers.append("set-cookie", setCookie);
  return Response.json(body, { status, headers });
}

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

describe("GET /api/auth/oauth/[provider]/callback", () => {
  it("sesion: envía code, state y vínculo; emite la sesión y navega a / desde una página", async () => {
    fetchMock.mockResolvedValue(
      apiResponse({ resultado: "sesion" }, 200, "access_token=aaa.bbb; Max-Age=28800; Path=/; HttpOnly; SameSite=Strict"),
    );

    const res = await callback("google", "?code=c0d3&state=st4te");

    const [url, init] = fetchMock.mock.calls[0];
    expect(`${init.method} ${url}`).toBe("POST http://api.test/auth/oauth/google/callback");
    expect(JSON.parse(String(init.body))).toEqual({ code: "c0d3", state: "st4te", vinculo: VINCULO });
    const headers = new Headers(init.headers);
    expect(headers.has("cookie")).toBe(false);
    expect(headers.get("x-client-ip")).toBe("203.0.113.7");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.getSetCookie()).toEqual([
      BORRAR_VINCULO,
      "access_token=aaa.bbb; Path=/; Max-Age=28800; HttpOnly; SameSite=Strict",
    ]);
    expect(await destino(res)).toBe("/");
  });

  it("en producción las cookies son Secure", async () => {
    vi.stubEnv("NODE_ENV", "production");
    fetchMock.mockResolvedValue(
      apiResponse({ resultado: "sesion" }, 200, "access_token=aaa.bbb; Max-Age=28800; Path=/"),
    );

    const res = await callback("google", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([
      `${BORRAR_VINCULO}; Secure`,
      "access_token=aaa.bbb; Path=/; Max-Age=28800; HttpOnly; SameSite=Strict; Secure",
    ]);
  });

  it("sesion sin una cookie utilizable va a /ingresar?error=no_disponible", async () => {
    fetchMock.mockResolvedValue(apiResponse({ resultado: "sesion" }));

    const res = await callback("google", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe("/ingresar?error=no_disponible&proveedor=google");
  });

  it("vinculado: va a /cuenta?vinculado=<provider> sin cookie de sesión", async () => {
    fetchMock.mockResolvedValue(apiResponse({ resultado: "vinculado" }));

    const res = await callback("discord", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe("/cuenta?vinculado=discord");
  });

  it("confirmado: va a /cuenta?confirmado=<provider> sin cookie de sesión (T6, R29)", async () => {
    fetchMock.mockResolvedValue(apiResponse({ resultado: "confirmado" }));

    const res = await callback("google", "?code=c&state=s");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe("/cuenta?confirmado=google");
  });

  it("elegir_usuario: guarda el pendiente en una cookie Lax de 15 min y va a /registro/usuario", async () => {
    fetchMock.mockResolvedValue(apiResponse({ resultado: "elegir_usuario", pendiente: PENDIENTE }));

    const res = await callback("google", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([
      BORRAR_VINCULO,
      `oauth_pendiente=${PENDIENTE}; Path=/; Max-Age=900; HttpOnly; SameSite=Lax`,
    ]);
    expect(await destino(res)).toBe("/registro/usuario?proveedor=google");
  });

  it("elegir_usuario con un pendiente malformado va a /ingresar?error=no_disponible", async () => {
    fetchMock.mockResolvedValue(apiResponse({ resultado: "elegir_usuario", pendiente: "a;b=c" }));

    const res = await callback("google", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe("/ingresar?error=no_disponible&proveedor=google");
  });

  it.each([
    ["access_denied", "cancelado"],
    ["server_error", "oauth_invalido"],
  ])("?error=%s del proveedor va a /ingresar?error=%s sin llamar a la API", async (error, codigo) => {
    const res = await callback("google", `?error=${error}&state=s`);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe(`/ingresar?error=${codigo}&proveedor=google`);
  });

  it.each([
    ["sin cookie de vínculo", "?code=c&state=s", null],
    ["un vínculo malformado", "?code=c&state=s", "oauth_vinculo=a%3Bb"],
    ["sin code", "?state=s", `oauth_vinculo=${VINCULO}`],
    ["sin state", "?code=c", `oauth_vinculo=${VINCULO}`],
    ["un code enorme", `?code=${"c".repeat(2049)}&state=s`, `oauth_vinculo=${VINCULO}`],
  ])("con %s va a /ingresar?error=oauth_invalido sin llamar a la API", async (_caso, query, cookie) => {
    const res = await callback("google", query, cookie);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(await destino(res)).toBe("/ingresar?error=oauth_invalido&proveedor=google");
  });

  it.each([
    ["409 email_existente", () => apiResponse({ message: "x", codigo: "email_existente" }, 409), "email_existente"],
    [
      "400 email_no_verificado_proveedor",
      () => apiResponse({ message: "x", codigo: "email_no_verificado_proveedor" }, 400),
      "email_no_verificado_proveedor",
    ],
    ["400 sin código", () => apiResponse({ message: ["code es obligatorio"] }, 400), "oauth_invalido"],
    ["503 sin código", () => apiResponse({ message: "x" }, 503), "no_disponible"],
    ["un resultado desconocido", () => apiResponse({ resultado: "otro" }), "no_disponible"],
  ])("un %s va a /ingresar con el error y no emite sesión", async (_caso, respuesta, codigo) => {
    fetchMock.mockResolvedValue(respuesta());

    const res = await callback("google", "?code=c&state=s");

    expect(res.headers.getSetCookie()).toEqual([BORRAR_VINCULO]);
    expect(await destino(res)).toBe(`/ingresar?error=${codigo}&proveedor=google`);
  });

  it("sin respuesta de la API va a /ingresar?error=no_disponible", async () => {
    fetchMock.mockRejectedValue(new Error("caída con c0d3"));

    const res = await callback("google", "?code=c0d3&state=s");

    expect(await destino(res)).toBe("/ingresar?error=no_disponible&proveedor=google");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("c0d3");
  });

  it("un proveedor desconocido responde 404 sin llamar a la API", async () => {
    const res = await callback("github", "?code=c&state=s");

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
