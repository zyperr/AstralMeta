import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  cancelDeletionAction,
  changePasswordAction,
  changeUsernameAction,
  confirmIdentityAction,
  deleteAccountAction,
  removeIdentityAction,
  removePasswordAction,
  requestPasswordCodeAction,
} from "./cuenta.actions";

const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";
const LOGIN = "/ingresar?next=/cuenta";
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const store = { get: vi.fn(), set: vi.fn() };

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call];
  return {
    request: `${init.method} ${url}`,
    cookie: new Headers(init.headers).get("cookie"),
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  };
}

function withToken(value?: string) {
  store.get.mockImplementation((name: string) =>
    name === "access_token" && value !== undefined ? { name, value } : undefined,
  );
}

const cleared = {
  name: "access_token",
  value: "",
  maxAge: 0,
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
  vi.mocked(refresh).mockClear();
  vi.mocked(cookies).mockResolvedValue(store as never);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "development");
  vi.spyOn(console, "error").mockImplementation(() => {});
  withToken("aaa.bbb");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sesión", () => {
  it("sin cookie manda a /ingresar sin llamar a la API", async () => {
    withToken(undefined);
    await expect(changeUsernameAction(form({ username: "nuevo" }))).rejects.toThrow(`REDIRECT ${LOGIN}`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("una sesión vencida (401) manda a /ingresar", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "Sesión inválida o expirada" }, { status: 401 }));
    await expect(cancelDeletionAction()).rejects.toThrow(`REDIRECT ${LOGIN}`);
  });
});

describe("changeUsernameAction (R10)", () => {
  it("envía el nombre con la sesión y refresca la página", async () => {
    fetchMock.mockResolvedValue(Response.json({ username: "nuevo" }));

    expect(await changeUsernameAction(form({ username: "Nuevo" }))).toEqual({ ok: true, error: null });
    expect(sent()).toEqual({
      request: "PATCH http://api.test/account/username",
      cookie: "access_token=aaa.bbb",
      body: { username: "Nuevo" },
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("la regla de 30 días devuelve el mensaje de la API", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { message: "Podés volver a cambiar el nombre de usuario a partir del 20/01/2027." },
        { status: 400 },
      ),
    );
    expect(await changeUsernameAction(form({ username: "otro" }))).toEqual({
      ok: false,
      error: "Podés volver a cambiar el nombre de usuario a partir del 20/01/2027.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("contraseña (R28)", () => {
  it("con la actual: re-emite la cookie de esta sesión", async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 204,
        headers: { "set-cookie": "access_token=ccc.ddd; Max-Age=2592000; Path=/; HttpOnly" },
      }),
    );

    expect(
      await changePasswordAction(form({ actual: "clave vieja larga", nueva: "Clave nueva-larga 1" })),
    ).toEqual({ ok: true, error: null });
    expect(sent()).toEqual({
      request: "PUT http://api.test/account/password",
      cookie: "access_token=aaa.bbb",
      body: { actual: "clave vieja larga", nueva: "Clave nueva-larga 1" },
    });
    expect(store.set).toHaveBeenCalledExactlyOnceWith({
      ...cleared,
      value: "ccc.ddd",
      maxAge: 2592000,
    });
  });

  it("sin contraseña: envía el código en lugar de la actual", async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 204, headers: { "set-cookie": "access_token=c.d; Max-Age=60; Path=/" } }),
    );
    await changePasswordAction(form({ codigo: "123456", nueva: "Clave nueva-larga 1" }));
    expect(sent().body).toEqual({ codigo: "123456", nueva: "Clave nueva-larga 1" });
  });

  it("la actual incorrecta (401 con su mensaje) no cierra la sesión (L17)", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "La contraseña es incorrecta." }, { status: 401 }));

    expect(await changePasswordAction(form({ actual: "x", nueva: "Clave nueva-larga 1" }))).toEqual({
      ok: false,
      error: "La contraseña es incorrecta.",
    });
    expect(redirect).not.toHaveBeenCalled();
    expect(store.set).not.toHaveBeenCalled();
  });

  it("valida la nueva antes de llamar a la API", async () => {
    expect(await changePasswordAction(form({ actual: "x", nueva: "corta" }))).toEqual({
      ok: false,
      error: "Mínimo 12 caracteres (llevás 5).",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pedir el código usa la sesión y devuelve la espera de un 429", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ mensaje: "x" }, { status: 202 }));
    expect(await requestPasswordCodeAction()).toEqual({ ok: true, error: null });
    expect(sent().request).toBe("POST http://api.test/account/password/codigo");

    fetchMock.mockResolvedValueOnce(
      Response.json({ message: "Esperá un momento antes de pedir otro código." }, { status: 429, headers: { "retry-after": "50" } }),
    );
    expect(await requestPasswordCodeAction()).toEqual({
      ok: false,
      error: "Esperá un momento antes de pedir otro código.",
      retryAfter: 50,
    });
  });
});

describe("métodos de acceso (R27)", () => {
  it("quitar un proveedor", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await removeIdentityAction(form({ provider: "discord" }))).toEqual({ ok: true, error: null });
    expect(sent().request).toBe("DELETE http://api.test/account/identities/discord");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("un proveedor desconocido no llama a la API", async () => {
    expect(await removeIdentityAction(form({ provider: "github" }))).toEqual({
      ok: false,
      error: "Ese método de acceso no existe.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("el último método devuelve el mensaje de la API", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "No podés quitar tu único método de acceso." }, { status: 409 }));
    expect(await removePasswordAction()).toEqual({ ok: false, error: "No podés quitar tu único método de acceso." });
    expect(sent().request).toBe("DELETE http://api.test/account/password");
  });
});

describe("confirmIdentityAction (B-004)", () => {
  it("envía la contraseña con la sesión y refresca la página", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await confirmIdentityAction(form({ password: "clave larga 123" }))).toEqual({ ok: true, error: null });
    expect(sent()).toEqual({
      request: "POST http://api.test/account/confirm",
      cookie: "access_token=aaa.bbb",
      body: { password: "clave larga 123" },
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("si después se sale hacia el proveedor no refresca: la navegación cortaría esa respuesta", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await confirmIdentityAction(form({ password: "clave larga 123", salir: "on" }))).toEqual({
      ok: true,
      error: null,
    });
    expect(sent().body).toEqual({ password: "clave larga 123" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sin contraseña no llama a la API", async () => {
    expect(await confirmIdentityAction(form({}))).toEqual({ ok: false, error: "Ingresá tu contraseña actual." });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("una contraseña incorrecta (401) devuelve el mensaje de la API, no manda a /ingresar", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ statusCode: 401, message: "La contraseña es incorrecta." }, { status: 401 }),
    );

    expect(await confirmIdentityAction(form({ password: "mala" }))).toEqual({
      ok: false,
      error: "La contraseña es incorrecta.",
    });
    expect(redirect).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("el 429 trae los segundos de espera", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Demasiados intentos con la contraseña. Probá de nuevo más tarde." }, { status: 429, headers: { "retry-after": "3600" } }),
    );

    expect(await confirmIdentityAction(form({ password: "x" }))).toEqual({
      ok: false,
      error: "Demasiados intentos con la contraseña. Probá de nuevo más tarde.",
      retryAfter: 3600,
    });
  });

  it("una cuenta sin contraseña (400) devuelve el mensaje de la API", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Tu cuenta no tiene contraseña: confirmá con Google o Discord." }, { status: 400 }),
    );

    expect(await confirmIdentityAction(form({ password: "x" }))).toEqual({
      ok: false,
      error: "Tu cuenta no tiene contraseña: confirmá con Google o Discord.",
    });
  });
});

describe("quitar métodos sin confirmación (B-004)", () => {
  it("la API pide confirmar: devuelve el código para volver a mostrar el paso", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json(
        { message: "Confirmá que sos vos para hacer este cambio.", codigo: "reautenticacion_requerida" },
        { status: 403 },
      ),
    );

    expect(await removePasswordAction()).toEqual({
      ok: false,
      error: "Confirmá que sos vos para hacer este cambio.",
      codigo: "reautenticacion_requerida",
    });
    expect(await removeIdentityAction(form({ provider: "google" }))).toEqual({
      ok: false,
      error: "Confirmá que sos vos para hacer este cambio.",
      codigo: "reautenticacion_requerida",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("borrado (R29-R31)", () => {
  it("programa el borrado, borra la cookie y va a /ingresar con la fecha", async () => {
    fetchMock.mockResolvedValue(Response.json({ borradoProgramadoPara: "2027-01-12T03:00:00.000Z" }));

    await expect(deleteAccountAction(form({ username: "zyper", password: "clave larga 123" }))).rejects.toThrow(
      "REDIRECT /ingresar?aviso=borrado&fecha=2027-01-12T03%3A00%3A00.000Z",
    );
    expect(sent()).toEqual({
      request: "POST http://api.test/account/delete",
      cookie: "access_token=aaa.bbb",
      body: { username: "zyper", password: "clave larga 123" },
    });
    expect(store.set).toHaveBeenCalledExactlyOnceWith(cleared);
  });

  it("sin contraseña (cuenta solo con proveedor) envía solo el nombre", async () => {
    fetchMock.mockResolvedValue(Response.json({ borradoProgramadoPara: "2027-01-12T03:00:00.000Z" }));
    await expect(deleteAccountAction(form({ username: "lumi" }))).rejects.toThrow("REDIRECT /ingresar");
    expect(sent().body).toEqual({ username: "lumi" });
  });

  it("sin reautenticación devuelve el código para ofrecer el proveedor", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          message: "Volvé a ingresar con Google o Discord para confirmar que sos vos.",
          codigo: "reautenticacion_requerida",
        },
        { status: 403 },
      ),
    );
    expect(await deleteAccountAction(form({ username: "lumi" }))).toEqual({
      ok: false,
      error: "Volvé a ingresar con Google o Discord para confirmar que sos vos.",
      codigo: "reautenticacion_requerida",
    });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("la contraseña incorrecta no cierra la sesión", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "La contraseña es incorrecta." }, { status: 401 }));
    expect(await deleteAccountAction(form({ username: "zyper", password: "x" }))).toEqual({
      ok: false,
      error: "La contraseña es incorrecta.",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("sin nombre no llama a la API", async () => {
    expect(await deleteAccountAction(form({ username: " " }))).toEqual({
      ok: false,
      error: "Escribí tu nombre de usuario para confirmar.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancelar el borrado refresca la página", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await cancelDeletionAction()).toEqual({ ok: true, error: null });
    expect(sent().request).toBe("POST http://api.test/account/delete/cancel");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("sin respuesta de la API dice que no está disponible", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await cancelDeletionAction()).toEqual({ ok: false, error: UNAVAILABLE });
  });
});
