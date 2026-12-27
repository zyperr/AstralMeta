import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "./service-unavailable";

describe("ServiceUnavailableError", () => {
  it("tiene un mensaje fijo", () => {
    const error = new ServiceUnavailableError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ServiceUnavailableError");
    expect(error.message).toBe("No se pudo comprobar la sesión.");
  });

  it("admite otro mensaje para fallos que no son de la sesión", () => {
    expect(new ServiceUnavailableError("No se pudo leer el contenido.").message).toBe(
      "No se pudo leer el contenido.",
    );
  });
});
