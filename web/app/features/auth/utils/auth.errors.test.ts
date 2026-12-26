import { describe, expect, it } from "vitest";
import { ServiceUnavailableError, loginErrorMessage } from "./auth.errors";

const UNAVAILABLE = "El servicio no está disponible. Inténtalo de nuevo en unos minutos.";

describe("loginErrorMessage", () => {
  it("traduce 400 y 401", () => {
    expect(loginErrorMessage(400, null)).toBe("Revisa el formato del email y la contraseña.");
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
    expect(loginErrorMessage(429, retryAfter)).toBe(
      `Demasiados intentos. Inténtalo de nuevo ${wait}.`,
    );
  });

  it.each([null, 200, 403, 404, 500, 503])("con el estado %j dice que no está disponible", (s) => {
    expect(loginErrorMessage(s, null)).toBe(UNAVAILABLE);
  });
});

describe("ServiceUnavailableError", () => {
  it("tiene un mensaje fijo", () => {
    const error = new ServiceUnavailableError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ServiceUnavailableError");
    expect(error.message).toBe("No se pudo comprobar la sesión.");
  });
});
