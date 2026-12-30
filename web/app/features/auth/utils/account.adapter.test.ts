import { afterEach, describe, expect, it, vi } from "vitest";
import { needsProviderConfirmation, accountMenuItems, toAccount, toSessionUser } from "./account.adapter";

afterEach(() => {
  vi.restoreAllMocks();
});

const api = {
  email: "zyper@correo.com",
  username: "zyper",
  tienePassword: true,
  metodos: ["discord"],
  usernameCambiableDesde: null,
  borradoProgramadoPara: null,
  identidadConfirmada: false,
};

describe("toAccount", () => {
  it("traduce GET /account al modelo", () => {
    expect(toAccount(api, new Date("2027-01-01T00:00:00Z"))).toEqual({
      email: "zyper@correo.com",
      username: "zyper",
      hasPassword: true,
      providers: ["discord"],
      usernameLockedUntil: null,
      deletionDate: null,
      identityConfirmed: false,
    });
  });

  it("pasa la confirmación reciente de identidad de esta sesión (B-004)", () => {
    expect(toAccount({ ...api, identidadConfirmada: true })?.identityConfirmed).toBe(true);
  });

  it("sin identidadConfirmada en el cuerpo la da por no confirmada", () => {
    expect(toAccount({ ...api, identidadConfirmada: undefined })?.identityConfirmed).toBe(false);
  });

  it("conserva la fecha de bloqueo solo si es futura", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    expect(toAccount({ ...api, usernameCambiableDesde: "2027-01-20T00:00:00.000Z" }, now)?.usernameLockedUntil).toBe(
      "2027-01-20T00:00:00.000Z",
    );
    expect(toAccount({ ...api, usernameCambiableDesde: "2026-12-01T00:00:00.000Z" }, now)?.usernameLockedUntil).toBeNull();
  });

  it("descarta métodos desconocidos con un aviso", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(toAccount({ ...api, metodos: ["google", "github"] })?.providers).toEqual(["google"]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("pasa el borrado programado", () => {
    expect(toAccount({ ...api, borradoProgramadoPara: "2027-01-12T00:00:00.000Z" })?.deletionDate).toBe(
      "2027-01-12T00:00:00.000Z",
    );
  });

  it.each([
    ["nulo", null],
    ["sin email", { ...api, email: "" }],
    ["sin tienePassword", { ...api, tienePassword: "si" }],
    ["sin métodos", { ...api, metodos: "google" }],
  ])("con un cuerpo %s devuelve null", (_caso, body) => {
    expect(toAccount(body)).toBeNull();
  });
});

describe("toSessionUser", () => {
  const me = {
    id: "1",
    email: "zyper@correo.com",
    role: "user",
    username: "zyper",
    borradoProgramadoPara: null,
  };

  it("se queda con lo que muestra el encabezado", () => {
    expect(toSessionUser(me)).toEqual({
      email: "zyper@correo.com",
      role: "user",
      username: "zyper",
      borradoProgramadoPara: null,
    });
  });

  it("un admin viejo puede no tener nombre", () => {
    expect(toSessionUser({ ...me, role: "admin", username: null })?.username).toBeNull();
  });

  it.each([
    ["nulo", null],
    ["rol desconocido", { ...me, role: "root" }],
    ["sin email", { ...me, email: "" }],
  ])("con %s devuelve null", (_caso, body) => {
    expect(toSessionUser(body)).toBeNull();
  });
});

describe("accountMenuItems", () => {
  const user = { email: "a@b.co", role: "user", username: "zyper", borradoProgramadoPara: null } as const;

  it("un jugador ve Mis personajes, Mi cuenta y Cerrar sesión", () => {
    expect(accountMenuItems(user)).toEqual([
      { kind: "link", href: "/mis-personajes", label: "Mis personajes" },
      { kind: "link", href: "/cuenta", label: "Mi cuenta" },
      { kind: "logout", label: "Cerrar sesión" },
    ]);
  });

  it("un admin ve además el Panel, primero", () => {
    expect(accountMenuItems({ ...user, role: "admin" })).toEqual([
      { kind: "link", href: "/admin", label: "Panel" },
      { kind: "link", href: "/mis-personajes", label: "Mis personajes" },
      { kind: "link", href: "/cuenta", label: "Mi cuenta" },
      { kind: "logout", label: "Cerrar sesión" },
    ]);
  });
});

describe("needsProviderConfirmation (borrar una cuenta sin contraseña, R29)", () => {
  it.each([
    [{ hasPassword: false, identityConfirmed: false }, false, true],
    // Ya confirmó en esta sesión, venga o no de `?confirmado=`: no se le pide otra vez.
    [{ hasPassword: false, identityConfirmed: true }, false, false],
    // La API respondió que la confirmación venció.
    [{ hasPassword: false, identityConfirmed: true }, true, true],
    // Con contraseña se confirma escribiéndola.
    [{ hasPassword: true, identityConfirmed: false }, false, false],
  ])("%j, vencida %s: %s", (account, expired, expected) => {
    expect(needsProviderConfirmation(account, expired)).toBe(expected);
  });
});
