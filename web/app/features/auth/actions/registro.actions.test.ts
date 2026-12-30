import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  completeOAuthAction,
  forgotPasswordAction,
  registerAction,
  resendCodeAction,
  resetPasswordAction,
  verifyEmailAction,
} from "./registro.actions";

const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";
const PASSWORD = " Una clave muy-larga 1 ";
const PENDIENTE = "p".repeat(43);
const SESSION = "access_token=aaa.bbb; Max-Age=28800; Path=/; HttpOnly";
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const store = { get: vi.fn(), set: vi.fn() };

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url,
    method: init.method,
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  }));
}

const withSession = (body: unknown = { email: "a@b.co", role: "user" }) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "set-cookie": SESSION, "content-type": "application/json" },
  });

const issued = {
  name: "access_token",
  value: "aaa.bbb",
  maxAge: 28800,
  httpOnly: true,
  sameSite: "strict",
  secure: false,
  path: "/",
};

beforeEach(() => {
  fetchMock.mockReset();
  store.get.mockReset();
  store.set.mockReset();
  vi.mocked(redirect).mockClear();
  vi.mocked(cookies).mockResolvedValue(store as never);
  vi.mocked(headers).mockResolvedValue(new Headers({ "x-real-ip": "203.0.113.7" }) as never);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "development");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("registerAction (paso 1)", () => {
  const datos = { email: " nadia@correo.com ", username: "Nadia_Ice", password: PASSWORD };

  it("envía email, nombre y contraseña y no emite cookie", async () => {
    fetchMock.mockResolvedValue(Response.json({ mensaje: "Te enviamos un código" }, { status: 202 }));

    expect(await registerAction(form(datos))).toEqual({ ok: true, error: null });
    expect(calls()).toEqual([
      {
        url: "http://api.test/auth/register",
        method: "POST",
        body: { email: "nadia@correo.com", username: "Nadia_Ice", password: PASSWORD },
      },
    ]);
    expect(store.set).not.toHaveBeenCalled();
  });

  it.each([
    [409, { message: "Ese nombre de usuario ya está en uso" }, "Ese nombre de usuario ya está en uso"],
    [
      400,
      { message: "La contraseña debe tener al menos 12 caracteres" },
      "La contraseña debe tener al menos 12 caracteres",
    ],
    [429, { message: "Esperá un momento antes de pedir otro código." }, "Esperá un momento antes de pedir otro código."],
    [503, { message: "x" }, UNAVAILABLE],
  ])("con %i devuelve el error", async (status, body, error) => {
    fetchMock.mockResolvedValue(Response.json(body, { status }));
    expect(await registerAction(form(datos))).toEqual({ ok: false, error });
  });

  it("sin datos no llama a la API", async () => {
    expect(await registerAction(form({ email: "a@b.co", username: "", password: PASSWORD }))).toEqual({
      ok: false,
      error: "Completá el email, el nombre de usuario y la contraseña.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("verifyEmailAction (paso 2)", () => {
  const datos = { email: "nadia@correo.com", codigo: "123456", password: PASSWORD, username: "Nadia_Ice" };

  it("envía email, código, contraseña y nombre, emite la sesión y entra (R7)", async () => {
    fetchMock.mockResolvedValue(withSession());

    await expect(verifyEmailAction(form(datos))).rejects.toThrow("REDIRECT /");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/");
    expect(calls()).toEqual([
      {
        url: "http://api.test/auth/verify-email",
        method: "POST",
        body: { email: "nadia@correo.com", codigo: "123456", password: PASSWORD, username: "Nadia_Ice" },
      },
    ]);
    expect(store.set).toHaveBeenCalledExactlyOnceWith(issued);
  });

  it("desde /ingresar respeta el next", async () => {
    fetchMock.mockResolvedValue(withSession());
    await expect(verifyEmailAction(form({ ...datos, next: "/admin" }))).rejects.toThrow("REDIRECT /admin");
  });

  it("un código incorrecto devuelve el mensaje sin cookie", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "El código es incorrecto o venció. Pedí uno nuevo." }, { status: 400 }),
    );
    expect(await verifyEmailAction(form(datos))).toEqual({
      ok: false,
      error: "El código es incorrecto o venció. Pedí uno nuevo.",
    });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("un 409 marca que hay que elegir otro nombre", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "Ese nombre de usuario ya está en uso" }, { status: 409 }));
    expect(await verifyEmailAction(form(datos))).toEqual({
      ok: false,
      error: "Ese nombre de usuario ya está en uso",
      codigo: "username_en_uso",
    });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("sin nombre no llama a la API", async () => {
    expect(await verifyEmailAction(form({ ...datos, username: " " }))).toEqual({
      ok: false,
      error: "Elegí un nombre de usuario.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un 200 sin cookie es una falla de la API", async () => {
    fetchMock.mockResolvedValue(Response.json({ email: "a@b.co" }));
    expect(await verifyEmailAction(form(datos))).toEqual({ ok: false, error: UNAVAILABLE });
  });

  it("un código sin 6 dígitos no llama a la API", async () => {
    expect(await verifyEmailAction(form({ ...datos, codigo: "12a" }))).toEqual({
      ok: false,
      error: "Ingresá los 6 dígitos del código.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("resendCodeAction", () => {
  it("envía solo el email: la contraseña no sale del navegador", async () => {
    fetchMock.mockResolvedValue(Response.json({ mensaje: "x" }, { status: 202 }));

    expect(await resendCodeAction(form({ email: "nadia@correo.com", password: PASSWORD }))).toEqual({
      ok: true,
      error: null,
    });
    expect(calls()).toEqual([
      { url: "http://api.test/auth/verify-email/resend", method: "POST", body: { email: "nadia@correo.com" } },
    ]);
  });

  it("un 429 devuelve la espera para el contador", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { message: "Esperá un momento antes de pedir otro código." },
        { status: 429, headers: { "retry-after": "42" } },
      ),
    );
    expect(await resendCodeAction(form({ email: "nadia@correo.com" }))).toEqual({
      ok: false,
      error: "Esperá un momento antes de pedir otro código.",
      retryAfter: 42,
    });
  });
});

describe("recuperar contraseña", () => {
  it("forgot envía solo el email", async () => {
    fetchMock.mockResolvedValue(Response.json({ mensaje: "x" }, { status: 202 }));
    expect(await forgotPasswordAction(form({ email: " zyper@correo.com " }))).toEqual({ ok: true, error: null });
    expect(calls()).toEqual([
      { url: "http://api.test/auth/password/forgot", method: "POST", body: { email: "zyper@correo.com" } },
    ]);
  });

  it("reset envía email, código y contraseña nueva, no abre sesión y vuelve a /ingresar con aviso", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      resetPasswordAction(form({ email: "zyper@correo.com", codigo: "654321", password: PASSWORD })),
    ).rejects.toThrow("REDIRECT /ingresar?aviso=contrasena_cambiada");
    expect(calls()[0]).toEqual({
      url: "http://api.test/auth/password/reset",
      method: "POST",
      body: { email: "zyper@correo.com", codigo: "654321", password: PASSWORD },
    });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("reset valida la contraseña antes de llamar a la API", async () => {
    expect(
      await resetPasswordAction(form({ email: "zyper@correo.com", codigo: "654321", password: "corta" })),
    ).toEqual({ ok: false, error: "Mínimo 12 caracteres (llevás 5)." });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("completeOAuthAction (/registro/usuario)", () => {
  const borrarPendiente = {
    name: "oauth_pendiente",
    value: "",
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: false,
  };

  function withPendiente(value?: string) {
    store.get.mockImplementation((name: string) =>
      name === "oauth_pendiente" && value !== undefined ? { name, value } : undefined,
    );
  }

  it("lee el pendiente de la cookie, crea la cuenta y emite la sesión", async () => {
    withPendiente(PENDIENTE);
    fetchMock.mockResolvedValue(withSession());

    await expect(completeOAuthAction(form({ username: "lumi" }))).rejects.toThrow("REDIRECT /");
    expect(calls()).toEqual([
      { url: "http://api.test/auth/oauth/complete", method: "POST", body: { pendiente: PENDIENTE, username: "lumi" } },
    ]);
    expect(store.set.mock.calls).toEqual([[borrarPendiente], [issued]]);
  });

  it.each([undefined, "a;b"])("sin un pendiente válido (%j) no llama a la API", async (value) => {
    withPendiente(value);
    expect(await completeOAuthAction(form({ username: "lumi" }))).toEqual({
      ok: false,
      error: "Pasaron más de 15 minutos o ya usaste este ingreso. Volvé a ingresar con Google o Discord.",
      codigo: "oauth_invalido",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un pendiente vencido en la API borra la cookie", async () => {
    withPendiente(PENDIENTE);
    fetchMock.mockResolvedValue(Response.json({ message: "x", codigo: "oauth_invalido" }, { status: 400 }));

    expect(await completeOAuthAction(form({ username: "lumi" }))).toMatchObject({
      ok: false,
      codigo: "oauth_invalido",
    });
    expect(store.set).toHaveBeenCalledExactlyOnceWith(borrarPendiente);
  });

  it("un nombre tomado o reservado conserva el pendiente para probar otro", async () => {
    withPendiente(PENDIENTE);
    fetchMock.mockResolvedValue(Response.json({ message: "Ese nombre de usuario está reservado" }, { status: 400 }));

    expect(await completeOAuthAction(form({ username: "astralmeta" }))).toEqual({
      ok: false,
      error: "Ese nombre de usuario está reservado",
    });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("email_existente borra el pendiente y explica cómo vincular (R17)", async () => {
    withPendiente(PENDIENTE);
    fetchMock.mockResolvedValue(
      Response.json(
        {
          message: "Ya existe una cuenta con ese email. Ingresá y vinculá Google desde tu cuenta.",
          codigo: "email_existente",
        },
        { status: 409 },
      ),
    );

    expect(await completeOAuthAction(form({ username: "lumi" }))).toEqual({
      ok: false,
      error: "Ya existe una cuenta con ese email. Ingresá y vinculá Google desde tu cuenta.",
      codigo: "email_existente",
    });
    expect(store.set).toHaveBeenCalledExactlyOnceWith(borrarPendiente);
  });
});
