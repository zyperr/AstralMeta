import { describe, expect, it } from "vitest";
import { hasOwnActionBar, isAuthFlowPath, ROUTES } from "./routes";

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

describe("hasOwnActionBar (la navegación inferior se esconde en móvil)", () => {
  it.each(["/mis-personajes/agregar", "/mis-personajes/agregar/", "/mis-personajes/1102/editar", "/mis-personajes/8005/editar/"])(
    "%s lleva su propia barra",
    (path) => {
      expect(hasOwnActionBar(path)).toBe(true);
    },
  );

  it.each(["/mis-personajes", "/mis-personajes/1102", "/mis-personajes/agregarx", "/mis-personajes/abc/editar", "/mis-personajes/1102/editar/mas", "/characters/1102/editar", "/", "/cuenta", ""])(
    "%j conserva la navegación",
    (path) => {
      expect(hasOwnActionBar(path)).toBe(false);
    },
  );

  it("sin ruta conserva la navegación", () => {
    expect(hasOwnActionBar(null)).toBe(false);
  });

  it("las rutas del editor", () => {
    expect(ROUTES.misPersonajesAgregar).toBe("/mis-personajes/agregar");
    expect(ROUTES.misPersonajeEditar(1102)).toBe("/mis-personajes/1102/editar");
  });
});
