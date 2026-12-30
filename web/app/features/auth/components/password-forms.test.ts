import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Solo interesa el HTML del servidor: las acciones no se ejecutan.
vi.mock("../actions/auth.actions", () => ({}));
vi.mock("../actions/cuenta.actions", () => ({}));
vi.mock("../actions/registro.actions", () => ({}));

import { LoginForm } from "./LoginForm";
import { RegistroFlow } from "./RegistroFlow";
import { ConfirmIdentityStep, SecurityTab } from "./SecurityTab";

const account = {
  email: "nadia@correo.com",
  username: "nadia",
  hasPassword: true,
  providers: [],
  usernameLockedUntil: null,
  deletionDate: null,
  identityConfirmed: false,
};

// Antes de hidratar, el navegador envía el formulario solo: con GET la contraseña quedaría en la URL.
describe("formularios con contraseña en el HTML del servidor", () => {
  it.each<[string, ReactElement]>([
    ["/ingresar", createElement(LoginForm, { next: null })],
    ["/registro", createElement(RegistroFlow)],
    ["/cuenta", createElement(SecurityTab, { account, role: "user", confirmedWith: null })],
    [
      "/cuenta (confirmar identidad)",
      createElement(ConfirmIdentityStep, {
        account: { ...account, hasPassword: true },
        change: { kind: "remove-password" },
        onConfirmed: () => {},
        onCancel: () => {},
      }),
    ],
  ])("%s usa method=post", (_ruta, elemento) => {
    const forms = renderToStaticMarkup(elemento).match(/<form[^>]*>/g) ?? [];

    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) expect(form).toContain('method="post"');
  });
});

describe("paso de confirmar identidad (B-004)", () => {
  const step = (hasPassword: boolean, providers: ("google" | "discord")[]) =>
    renderToStaticMarkup(
      createElement(ConfirmIdentityStep, {
        account: { ...account, hasPassword, providers },
        change: { kind: "remove", provider: "google" },
        onConfirmed: () => {},
        onCancel: () => {},
      }),
    );

  it("con contraseña: campo accesible, sin la contraseña en ninguna URL", () => {
    const html = step(true, ["google"]);

    expect(html).toContain("Confirmá que sos vos");
    expect(html).toContain("quitar Google");
    expect(html).toMatch(/<label[^>]*for="confirmar-password"/);
    expect(html).toContain('autoComplete="current-password"');
    expect(html).not.toMatch(/href="[^"]*password/);
  });

  it("sin contraseña: botones para confirmar con cada proveedor vinculado, sin formulario", () => {
    const html = step(false, ["google", "discord"]);

    expect(html).not.toContain("<form");
    expect(html).toContain('href="/api/auth/oauth/google/start?modo=confirmar"');
    expect(html).toContain('href="/api/auth/oauth/discord/start?modo=confirmar"');
    expect(html).toContain("Confirmar con Google");
    expect(html).toContain("Confirmar con Discord");
  });
});
