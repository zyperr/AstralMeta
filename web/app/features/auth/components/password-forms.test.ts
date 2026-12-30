import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Solo interesa el HTML del servidor: las acciones no se ejecutan.
vi.mock("../actions/auth.actions", () => ({}));
vi.mock("../actions/cuenta.actions", () => ({}));
vi.mock("../actions/registro.actions", () => ({}));

import { LoginForm } from "./LoginForm";
import { RegistroFlow } from "./RegistroFlow";
import { SecurityTab } from "./SecurityTab";

const account = {
  email: "nadia@correo.com",
  username: "nadia",
  hasPassword: true,
  providers: [],
  usernameLockedUntil: null,
  deletionDate: null,
};

// Antes de hidratar, el navegador envía el formulario solo: con GET la contraseña quedaría en la URL.
describe("formularios con contraseña en el HTML del servidor", () => {
  it.each<[string, ReactElement]>([
    ["/ingresar", createElement(LoginForm, { next: null })],
    ["/registro", createElement(RegistroFlow)],
    ["/cuenta", createElement(SecurityTab, { account, role: "user", confirmedWith: null })],
  ])("%s usa method=post", (_ruta, elemento) => {
    const forms = renderToStaticMarkup(elemento).match(/<form[^>]*>/g) ?? [];

    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) expect(form).toContain('method="post"');
  });
});
