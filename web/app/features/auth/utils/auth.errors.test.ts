import { describe, expect, it } from "vitest";
import {
  accountNotice,
  apiErrorMessage,
  formatDate,
  loginErrorMessage,
  loginNotice,
  oauthNotice,
} from "./auth.errors";

const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";

describe("loginErrorMessage", () => {
  it("traduce 400 y 401", () => {
    expect(loginErrorMessage(400, null)).toBe("Revisá el formato del email y la contraseña.");
    expect(loginErrorMessage(401, null)).toBe("Email o contraseña incorrectos");
  });

  it.each([
    ["42", "en 42 segundos"],
    [" 2 ", "en 2 segundos"],
    ["1", "en 1 segundo"],
    [null, "en unos segundos"],
    ["", "en unos segundos"],
    ["0", "en unos segundos"],
    ["-3", "en unos segundos"],
    ["1.5", "en unos segundos"],
    ["Wed, 21 Oct 2026 07:28:00 GMT", "en unos segundos"],
  ])("en un 429 con Retry-After %j dice %s", (retryAfter, wait) => {
    expect(loginErrorMessage(429, retryAfter)).toBe(`Demasiados intentos. Probá de nuevo ${wait}.`);
  });

  it.each([null, 200, 404, 500, 503])("con el estado %j dice que no está disponible", (s) => {
    expect(loginErrorMessage(s, null)).toBe(UNAVAILABLE);
  });
});

describe("apiErrorMessage", () => {
  it("usa el mensaje de la API en un 4xx", () => {
    expect(
      apiErrorMessage({ status: 409, body: { message: "Ese nombre de usuario ya está en uso" }, retryAfter: null }),
    ).toBe("Ese nombre de usuario ya está en uso");
  });

  it("en un 429 usa el mensaje de la API o la espera", () => {
    expect(
      apiErrorMessage({
        status: 429,
        body: { message: "Esperá un momento antes de pedir otro código." },
        retryAfter: "30",
      }),
    ).toBe("Esperá un momento antes de pedir otro código.");
    expect(apiErrorMessage({ status: 429, body: undefined, retryAfter: "5" })).toBe(
      "Demasiados intentos. Probá de nuevo en 5 segundos.",
    );
  });

  it.each([
    ["una lista de validación", 400, { message: ["email debe ser un email válido"] }],
    ["un cuerpo vacío", 400, undefined],
    ["un mensaje vacío", 400, { message: "" }],
  ])("con %s usa el texto de respaldo", (_caso, status, body) => {
    expect(apiErrorMessage({ status, body, retryAfter: null }, "Revisá los datos.")).toBe(
      "Revisá los datos.",
    );
  });

  it.each([null, 500, 502, 503])("con %j dice que no está disponible, aunque traiga mensaje", (status) => {
    expect(apiErrorMessage({ status, body: { message: "Redis caído" }, retryAfter: null })).toBe(
      UNAVAILABLE,
    );
  });
});

describe("oauthNotice (códigos de /ingresar?error=)", () => {
  it.each([
    ["cancelado", null, "info", "Cancelaste el ingreso con el proveedor. Podés probar de nuevo."],
    ["oauth_invalido", "google", "error", "El ingreso con el proveedor venció o no es válido. Probá de nuevo."],
    ["no_disponible", null, "error", UNAVAILABLE],
    ["demasiados_intentos", null, "error", "Demasiados intentos. Probá de nuevo en unos segundos."],
    [
      "email_no_verificado_proveedor",
      "google",
      "error",
      "Tu email no está verificado en Google. Verificalo ahí y probá de nuevo.",
    ],
    ["admin_sin_oauth", "discord", "error", "Las cuentas de administrador ingresan solo con email y contraseña."],
    ["cuenta_inactiva", "google", "error", "Esta cuenta está desactivada."],
    ["identidad_en_otra_cuenta", "discord", "error", "Ese método ya está vinculado a otra cuenta."],
    ["proveedor_ya_vinculado", "discord", "error", "Tu cuenta ya tiene vinculada otra cuenta de Discord."],
    ["reautenticacion_invalida", "google", "error", "Esa cuenta de Google no está vinculada a tu cuenta."],
    [
      "email_existente",
      "discord",
      "error",
      "Ya existe una cuenta con ese email. Ingresá y vinculá Discord desde tu cuenta.",
    ],
    [
      "proveedor_no_disponible",
      "google",
      "error",
      "El ingreso con Google no está disponible en este momento. Probá de nuevo en unos minutos.",
    ],
  ] as const)("%s (%s) es un %s con el texto acordado", (codigo, proveedor, tone, text) => {
    expect(oauthNotice(codigo, proveedor)).toEqual({ tone, text });
  });

  it("sin proveedor conocido nombra a los dos", () => {
    expect(oauthNotice("email_existente", "github")?.text).toBe(
      "Ya existe una cuenta con ese email. Ingresá y vinculá Google o Discord desde tu cuenta.",
    );
  });

  it("un código desconocido muestra un error genérico", () => {
    expect(oauthNotice("algo_nuevo", null)).toEqual({
      tone: "error",
      text: "No pudimos completar el ingreso con el proveedor. Probá de nuevo.",
    });
  });

  it.each([null, undefined, ""])("sin código (%j) no muestra nada", (codigo) => {
    expect(oauthNotice(codigo, null)).toBeNull();
  });
});

describe("loginNotice", () => {
  it("avisa la contraseña cambiada", () => {
    expect(loginNotice("contrasena_cambiada", null)).toEqual({
      tone: "ok",
      text: "Guardamos tu contraseña nueva. Ingresá con ella.",
    });
  });

  it("avisa el borrado programado con la fecha", () => {
    expect(loginNotice("borrado", "2027-01-12T03:00:00.000Z")).toEqual({
      tone: "info",
      text: "Tu cuenta se borra el 12/01/2027. Si ingresás antes de esa fecha, podés cancelar el borrado.",
    });
  });

  it("sin una fecha válida no inventa una", () => {
    expect(loginNotice("borrado", "mañana")).toEqual({
      tone: "info",
      text: "Tu cuenta quedó programada para borrarse en 14 días. Si ingresás antes, podés cancelar el borrado.",
    });
  });

  it.each([null, "otro"])("con %j no muestra nada", (aviso) => {
    expect(loginNotice(aviso, null)).toBeNull();
  });
});

describe("accountNotice", () => {
  it("vinculado y confirmado son avisos de éxito", () => {
    expect(accountNotice({ vinculado: "discord" })).toEqual({
      tone: "ok",
      text: "Vinculaste Discord. Ya podés ingresar con él.",
    });
    expect(accountNotice({ confirmado: "google" })).toEqual({
      tone: "ok",
      text: "Confirmaste que sos vos con Google. Tenés 10 minutos para hacer el cambio o borrar la cuenta.",
    });
  });

  it("un error del proveedor usa los mismos textos que /ingresar", () => {
    expect(accountNotice({ error: "identidad_en_otra_cuenta", proveedor: "google" })).toEqual({
      tone: "error",
      text: "Ese método ya está vinculado a otra cuenta.",
    });
  });

  it("reautenticacion_requerida pide confirmar la identidad", () => {
    expect(accountNotice({ error: "reautenticacion_requerida" })).toEqual({
      tone: "error",
      text: "Confirmá que sos vos para hacer este cambio.",
    });
  });

  it("ignora proveedores desconocidos y la ausencia de parámetros", () => {
    expect(accountNotice({ vinculado: "github" })).toBeNull();
    expect(accountNotice({})).toBeNull();
  });
});

describe("formatDate", () => {
  it("da dd/mm/aaaa en UTC", () => {
    expect(formatDate("2027-01-12T23:30:00.000Z")).toBe("12/01/2027");
  });

  it.each([null, "", "no-es-fecha"])("con %j devuelve null", (value) => {
    expect(formatDate(value)).toBeNull();
  });
});
