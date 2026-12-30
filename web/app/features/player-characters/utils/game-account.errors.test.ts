import { describe, expect, it } from "vitest";
import { formatWait, gameFailure, parseRetryAfter, UNAVAILABLE, UNREADABLE } from "./game-account.errors";

const res = (status: number | null, body: unknown = undefined, retryAfter: string | null = null) => ({ status, body, retryAfter });

describe("parseRetryAfter", () => {
  it.each([
    ["45", 45],
    [" 90 ", 90],
    ["3600", 3600],
  ])("%j → %s", (value, expected) => expect(parseRetryAfter(value)).toBe(expected));

  it.each([null, "", "0", "-3", "1.5", "abc", "Wed, 21 Oct 2026 07:28:00 GMT", "99999"])(
    "%j → null",
    (value) => expect(parseRetryAfter(value)).toBeNull(),
  );
});

describe("formatWait", () => {
  it.each([
    [1, "en 1 segundo"],
    [45, "en 45 segundos"],
    [60, "en 1 minuto"],
    [61, "en 2 minutos"],
    [120, "en 2 minutos"],
    [null, "en unos segundos"],
  ])("%s → %s", (seconds, text) => expect(formatWait(seconds)).toBe(text));
});

describe("gameFailure: cada código de error tiene su mensaje en voseo", () => {
  it.each([
    ["link", 409, "cuenta_ya_vinculada", "Ya vinculaste un UID. Desvinculalo para usar otro."],
    ["verify", 409, "sin_codigo", "No tenés un código vigente. Pedí uno nuevo."],
    ["verify", 409, "cuenta_ya_vinculada", "Tu cuenta ya tiene un UID vinculado."],
    ["verify", 404, "uid_no_encontrado", "Enka no encontró ese UID o no muestra personajes. Revisá el UID y que el juego muestre tus personajes en la vitrina."],
    ["sync", 409, "cuenta_no_vinculada", "No tenés un UID vinculado. Vinculalo desde tu cuenta."],
    ["sync", 409, "cuenta_cambio", "Tu vínculo cambió mientras sincronizábamos y no tocamos nada. Probá de nuevo."],
    ["sync", 404, "uid_no_encontrado", "Enka no encontró tu UID. No cambiamos nada de lo que ya tenías guardado."],
  ] as const)("%s %s %s", (action, status, codigo, message) => {
    expect(gameFailure(action, res(status, { message: "x", codigo }))).toMatchObject({ error: message, codigo });
  });

  it("código todavía no visible: lo dice y conserva el código, con la espera del Retry-After", () => {
    const out = gameFailure("verify", res(409, { codigo: "codigo_no_visible" }, "48"));
    expect(out).toEqual({
      error: "No encontramos el código en tu firma. El cambio puede tardar unos minutos en llegar a Enka: revisá que lo pegaste completo y probá de nuevo en 48 segundos. Tu código sigue vigente.",
      codigo: "codigo_no_visible",
      retryAfter: 48,
    });
  });

  it("código no visible sin Retry-After no inventa una espera", () => {
    const out = gameFailure("verify", res(409, { codigo: "codigo_no_visible" }));
    expect(out.retryAfter).toBeUndefined();
    expect(out.error).toContain("en unos segundos");
  });

  it("Enka no disponible: no cambió nada y avisa cuándo reintentar", () => {
    const out = gameFailure("sync", res(503, { codigo: "enka_no_disponible" }, "60"));
    expect(out).toEqual({
      error: "Enka no respondió. No cambiamos nada: seguís viendo tu última copia. Probá de nuevo en 1 minuto.",
      codigo: "enka_no_disponible",
      retryAfter: 60,
    });
  });

  it("Enka no disponible al verificar", () => {
    const out = gameFailure("verify", res(503, { codigo: "enka_no_disponible" }, null));
    expect(out.error).toBe("Enka no respondió. No cambiamos nada. Probá de nuevo en unos segundos.");
  });

  it("429 con Retry-After", () => {
    expect(gameFailure("sync", res(429, { message: "Demasiadas" }, "30"))).toEqual({
      error: "Enka pide esperar entre consultas. Probá de nuevo en 30 segundos.",
      retryAfter: 30,
    });
  });

  it("429 al pedir un código", () => {
    expect(gameFailure("link", res(429, {}, "600")).error).toBe("Pediste demasiados códigos. Probá de nuevo en 10 minutos.");
  });

  it("400 de UID inválido al vincular", () => {
    expect(gameFailure("link", res(400, { message: ["uid must be"] })).error).toBe("El UID tiene que tener 9 dígitos y no empezar con 0.");
  });

  it("un 503 sin código o la API sin respuesta nunca muestran su detalle", () => {
    expect(gameFailure("sync", res(503, { message: "ECONNREFUSED 10.0.0.1" })).error).toBe(UNAVAILABLE);
    expect(gameFailure("sync", res(null)).error).toBe(UNAVAILABLE);
    expect(gameFailure("sync", res(500, { message: "stack" })).error).toBe(UNAVAILABLE);
  });

  it("un código desconocido no se muestra crudo", () => {
    const out = gameFailure("sync", res(409, { codigo: "nuevo_codigo", message: "interno" }));
    expect(out.error).not.toContain("nuevo_codigo");
    expect(out.error).toBe("No pudimos completar la operación. Probá de nuevo en unos minutos.");
  });

  it("el texto del cuerpo se descarta: solo manda el código", () => {
    expect(gameFailure("verify", res(409, { codigo: "sin_codigo", message: "<script>" })).error).not.toContain("<script>");
  });

  it("textos fijos para respuestas ilegibles", () => {
    expect(UNREADABLE).toBe("La operación terminó, pero no pudimos leer la respuesta. Actualizá la página para ver el estado.");
  });
});
