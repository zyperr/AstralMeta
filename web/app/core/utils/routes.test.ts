import { describe, expect, it } from "vitest";
import { isAuthFlowPath } from "./routes";

describe("isAuthFlowPath (fila de navegación oculta en móvil)", () => {
  it.each(["/ingresar", "/registro", "/registro/usuario", "/recuperar", "/recuperar/"])(
    "%s es un flujo de cuenta",
    (path) => {
      expect(isAuthFlowPath(path)).toBe(true);
    },
  );

  it.each(["/", "/cuenta", "/admin", "/ingresarx", "/registros", "/characters", "/tier-list", ""])(
    "%j muestra la navegación",
    (path) => {
      expect(isAuthFlowPath(path)).toBe(false);
    },
  );

  it("sin ruta muestra la navegación", () => {
    expect(isAuthFlowPath(null)).toBe(false);
  });
});
