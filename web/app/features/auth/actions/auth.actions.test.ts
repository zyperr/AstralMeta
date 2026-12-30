import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginAction, logoutAction } from "./auth.actions";

const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";
const NOT_CLOSED = "No se pudo cerrar la sesión y sigue activa. Probá de nuevo en unos minutos.";
const PASSWORD = " clave muy secreta ";
const SESSION = "access_token=aaa.bbb; Max-Age=28800; Path=/; HttpOnly";
const fetchMock = vi.fn<typeof fetch>();
const store = { get: vi.fn(), set: vi.fn() };

function form(fields: Record<string, string | Blob>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const login = (extra: Record<string, string> = {}) =>
  loginAction(form({ email: "ana@example.com", password: PASSWORD, ...extra }));

function ok(body: unknown = { email: "ana@example.com", role: "user", borradoProgramadoPara: null }) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "set-cookie": SESSION, "content-type": "application/json" },
  });
}

function sentBody() {
  return JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
}

function withCookie(value?: string) {
  store.get.mockReturnValue(value === undefined ? undefined : { name: "access_token", value });
}

beforeEach(() => {
  fetchMock.mockReset();
  store.get.mockReset();
  store.set.mockReset();
  vi.mocked(redirect).mockClear();
  vi.mocked(cookies).mockResolvedValue(store as never);
  vi.mocked(headers).mockResolvedValue(new Headers() as never);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("loginAction", () => {
  it("emite la cookie y va al inicio", async () => {
    vi.stubEnv("NODE_ENV", "production");
    fetchMock.mockResolvedValue(ok());

    await expect(login()).rejects.toThrow("REDIRECT /");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/");
    expect(store.set).toHaveBeenCalledExactlyOnceWith({
      name: "access_token",
      value: "aaa.bbb",
      maxAge: 28800,
      httpOnly: true,
      sameSite: "strict",
      secure: true,
      path: "/",
    });
    // La contraseña llega sin recortar y "Recordarme" desmarcado va como false (R20).
    expect(sentBody()).toEqual({ email: "ana@example.com", password: PASSWORD, recordar: false });
  });

  it("con Recordarme marcado lo envía", async () => {
    fetchMock.mockResolvedValue(ok());
    await expect(login({ recordar: "on" })).rejects.toThrow("REDIRECT /");
    expect(sentBody().recordar).toBe(true);
  });

  it("vuelve al next propio (/admin desde /admin/login, R19)", async () => {
    fetchMock.mockResolvedValue(ok({ email: "a@b.co", role: "admin", borradoProgramadoPara: null }));
    await expect(login({ next: "/admin" })).rejects.toThrow("REDIRECT /admin");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/admin");
  });

  it("ignora un next a otro sitio", async () => {
    fetchMock.mockResolvedValue(ok());
    await expect(login({ next: "//evil.com" })).rejects.toThrow("REDIRECT /");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("con el borrado programado va a /cuenta para ofrecer cancelarlo (R31)", async () => {
    fetchMock.mockResolvedValue(
      ok({ email: "a@b.co", role: "user", borradoProgramadoPara: "2027-01-12T00:00:00.000Z" }),
    );
    await expect(login({ next: "/tier-list" })).rejects.toThrow("REDIRECT /cuenta");
  });

  it("una cuenta sin verificar pide el código sin emitir cookie (R5)", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { message: "Tenés que verificar tu email antes de ingresar.", codigo: "email_no_verificado" },
        { status: 403 },
      ),
    );

    expect(await login()).toEqual({
      error: "Tenés que verificar tu email antes de ingresar.",
      codigo: "email_no_verificado",
    });
    expect(store.set).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    [400, {}, "Revisá el formato del email y la contraseña."],
    [401, {}, "Email o contraseña incorrectos"],
    [429, { "retry-after": "12" }, "Demasiados intentos. Probá de nuevo en 12 segundos."],
    [403, {}, UNAVAILABLE],
    [503, {}, UNAVAILABLE],
    [200, {}, UNAVAILABLE],
    [200, { "set-cookie": "access_token=aaa; Path=/" }, UNAVAILABLE],
  ] as const)("con %i %j devuelve error sin emitir cookie", async (status, extra, error) => {
    fetchMock.mockResolvedValue(new Response(null, { status, headers: extra }));

    expect(await login()).toEqual({ error });
    expect(store.set).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("con la red caída dice que no está disponible", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await login()).toEqual({ error: UNAVAILABLE });
    expect(store.set).not.toHaveBeenCalled();
  });

  it.each<[string, Record<string, string | Blob>]>([
    ["sin campos", {}],
    ["sin contraseña", { email: "ana@example.com" }],
    ["sin email", { password: PASSWORD }],
    ["con email en blanco", { email: "   ", password: PASSWORD }],
    ["con un archivo como contraseña", { email: "a@b.co", password: new Blob(["x"]) }],
  ])("%s pide los datos sin llamar a la API", async (_, fields) => {
    expect(await loginAction(form(fields))).toEqual({ error: "Ingresá tu email y tu contraseña." });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("logoutAction", () => {
  const cleared = {
    name: "access_token",
    value: "",
    maxAge: 0,
    httpOnly: true,
    sameSite: "strict",
    secure: false,
    path: "/",
  };

  beforeEach(() => withCookie("aaa.bbb"));

  it.each([204, 401])("con %i borra la cookie y va al inicio", async (status) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));

    await expect(logoutAction()).rejects.toThrow("REDIRECT /");
    expect(redirect).toHaveBeenCalledWith("/");
    expect(store.set).toHaveBeenCalledExactlyOnceWith(cleared);
  });

  it.each([200, 403, 429, 500, 503])("con %i conserva la cookie", async (status) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));

    expect(await logoutAction()).toEqual({ error: NOT_CLOSED });
    expect(store.set).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("con la red caída conserva la cookie", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await logoutAction()).toEqual({ error: NOT_CLOSED });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("sin cookie va al inicio sin llamar a la API", async () => {
    withCookie(undefined);
    await expect(logoutAction()).rejects.toThrow("REDIRECT /");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.set).not.toHaveBeenCalled();
  });

  it("con una cookie mal formada la borra sin reenviarla", async () => {
    withCookie("a; b");
    await expect(logoutAction()).rejects.toThrow("REDIRECT /");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.set).toHaveBeenCalledExactlyOnceWith(cleared);
  });
});
