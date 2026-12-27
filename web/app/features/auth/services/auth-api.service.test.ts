import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));

import { requestMe } from "../../../core/services/private-api.service";
import { requestLogin, requestLogout } from "./auth-api.service";

const fetchMock = vi.fn<(url: string, init: RequestInit & { next?: unknown }) => Promise<Response>>();
const credentials = { email: "ana@example.com", password: "clave-muy-secreta" };
const visitor = new Headers({ "x-real-ip": "203.0.113.7" });

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call];
  return { url, init, headers: new Headers(init.headers) };
}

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

describe("llamadas a la API de autenticación", () => {
  it("las tres van sin caché, sin opciones de Next, sin redirecciones y con límite de tiempo", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 401 }));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    await requestLogin(credentials, visitor);
    await requestLogout("tok");
    await requestMe("tok");

    expect(fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
      "POST http://api.test/auth/login",
      "POST http://api.test/auth/logout",
      "GET http://api.test/auth/me",
    ]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.cache).toBe("no-store");
      expect(init).not.toHaveProperty("next");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
    expect(timeout.mock.calls).toEqual([[10_000], [10_000], [10_000]]);
  });

  it("login envía las credenciales en JSON y la IP del visitante, sin cookie", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    await requestLogin(credentials, visitor);

    const { init, headers } = sent();
    expect(JSON.parse(String(init.body))).toEqual(credentials);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("x-client-ip")).toBe("203.0.113.7");
    expect(headers.get("x-web-proxy-secret")).toBe("secreto");
    expect(headers.has("cookie")).toBe(false);
  });

  it("logout y me envían solo la cookie, sin cuerpo ni headers de IP", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 401 }));
    await requestLogout("aaa.bbb");
    await requestMe("aaa.bbb");

    for (const call of [0, 1]) {
      const { init, headers } = sent(call);
      expect(headers.get("cookie")).toBe("access_token=aaa.bbb");
      expect(headers.has("x-client-ip")).toBe(false);
      expect(headers.has("x-web-proxy-secret")).toBe(false);
      expect(init.body).toBeUndefined();
    }
  });

  it("login devuelve la sesión del Set-Cookie y el Retry-After", async () => {
    const headers = new Headers({ "retry-after": "30" });
    headers.append("set-cookie", "otra=1; Path=/");
    headers.append("set-cookie", "access_token=aaa.bbb; Max-Age=28800; Path=/; HttpOnly");
    fetchMock.mockResolvedValue(new Response(null, { status: 200, headers }));

    expect(await requestLogin(credentials, visitor)).toEqual({
      status: 200,
      retryAfter: "30",
      session: { token: "aaa.bbb", maxAge: 28800 },
    });
  });

  it("me devuelve el cuerpo; si no es JSON, lo deja sin definir", async () => {
    const user = { id: "1", email: "ana@example.com", role: "admin" };
    fetchMock.mockResolvedValueOnce(Response.json(user));
    expect(await requestMe("tok")).toEqual({ status: 200, body: user });

    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 200 }));
    expect(await requestMe("tok")).toEqual({ status: 200, body: undefined });
  });

  it("sin respuesta devuelve status null y no registra datos sensibles", async () => {
    fetchMock.mockRejectedValue(new Error("fallo con tok-secreto y ana@example.com"));

    expect(await requestLogin(credentials, visitor)).toEqual({
      status: null,
      retryAfter: null,
      session: null,
    });
    expect(await requestLogout("tok-secreto")).toBeNull();
    expect(await requestMe("tok-secreto")).toEqual({ status: null, body: undefined });

    expect(vi.mocked(console.error).mock.calls).toEqual([
      ["No se pudo contactar la API: auth/login"],
      ["No se pudo contactar la API: auth/logout"],
      ["No se pudo contactar la API: auth/me"],
    ]);
  });
});
