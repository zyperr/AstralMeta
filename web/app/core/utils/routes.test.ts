import { describe, expect, it } from "vitest";
import { isAuthFlowPath, ROUTES } from "./routes";

describe("isAuthFlowPath (fila de navegación oculta en móvil)", () => {
  it.each(["/ingresar", "/registro", "/registro/usuario", "/recuperar", "/recuperar/"])(
    "%s es un flujo de cuenta",
    (path) => {
      expect(isAuthFlowPath(path)).toBe(true);
    },
  );

  it.each(["/", "/cuenta", "/mis-personajes", "/mis-personajes/1102", "/admin", "/ingresarx", "/registros", "/characters", "/tier-list", ""])(
    "%j muestra la navegación",
    (path) => {
      expect(isAuthFlowPath(path)).toBe(false);
    },
  );

  it("sin ruta muestra la navegación", () => {
    expect(isAuthFlowPath(null)).toBe(false);
  });
});

describe("rutas de Mis personajes (US-16)", () => {
  it("la lista, el detalle y la pestaña Juego de la cuenta", () => {
    expect(ROUTES.misPersonajes).toBe("/mis-personajes");
    expect(ROUTES.misPersonaje(1102)).toBe("/mis-personajes/1102");
    expect(ROUTES.cuentaJuego).toBe("/cuenta?pestana=juego");
  });

  it("las rutas anteriores siguen igual", () => {
    expect(ROUTES.cuenta).toBe("/cuenta");
    expect(ROUTES.character(1102)).toBe("/characters/1102");
  });
});
