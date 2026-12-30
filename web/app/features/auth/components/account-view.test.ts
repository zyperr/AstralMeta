import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../actions/auth.actions", () => ({}));
vi.mock("../actions/cuenta.actions", () => ({}));
vi.mock("../actions/registro.actions", () => ({}));

import { AccountView } from "./AccountView";

const account = {
  email: "nadia@correo.com",
  username: "nadia",
  hasPassword: true,
  providers: [],
  usernameLockedUntil: null,
  deletionDate: null,
  identityConfirmed: false,
};

const render = (initialTab: "perfil" | "seguridad" | "juego") =>
  renderToStaticMarkup(
    createElement(AccountView, {
      account,
      role: "user",
      notice: null,
      confirmedWith: null,
      initialTab,
      gameTab: createElement("p", null, "CONTENIDO-JUEGO"),
    }),
  );

const tab = (html: string, id: string) => new RegExp(`<button[^>]*id="pestana-${id}"[^>]*>`).exec(html)?.[0] ?? "";
const panel = (html: string, id: string) => new RegExp(`<div[^>]*id="panel-${id}"[^>]*>`).exec(html)?.[0] ?? "";

describe("pestañas de /cuenta", () => {
  it("Perfil, Seguridad y Juego, con un solo título de página", () => {
    const html = render("perfil");
    expect(html.match(/role="tab"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Secciones de la cuenta"');
    for (const label of ["Perfil", "Seguridad", "Juego"]) expect(html).toContain(`>${label}</button>`);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("Perfil, como siempre: seleccionada, con su panel visible y los otros ocultos", () => {
    const html = render("perfil");
    expect(tab(html, "perfil")).toContain('aria-selected="true"');
    expect(tab(html, "perfil")).toContain('tabindex="0"');
    expect(tab(html, "seguridad")).toContain('aria-selected="false"');
    expect(tab(html, "seguridad")).toContain('tabindex="-1"');
    expect(panel(html, "perfil")).not.toContain("hidden");
    expect(panel(html, "seguridad")).toContain("hidden");
    expect(panel(html, "juego")).toContain("hidden");
  });

  it("Seguridad, como siempre, conserva el borrado de cuenta", () => {
    const html = render("seguridad");
    expect(tab(html, "seguridad")).toContain('aria-selected="true"');
    expect(panel(html, "seguridad")).not.toContain("hidden");
    expect(html).toContain("Borrar cuenta");
    expect(html).toContain("Métodos de acceso");
  });

  it("Juego: el contenido que arma la página, enlazado con su pestaña", () => {
    const html = render("juego");
    expect(tab(html, "juego")).toContain('aria-selected="true"');
    expect(tab(html, "juego")).toContain('aria-controls="panel-juego"');
    expect(panel(html, "juego")).toContain('aria-labelledby="pestana-juego"');
    expect(panel(html, "juego")).not.toContain("hidden");
    expect(html).toContain("CONTENIDO-JUEGO");
    expect(panel(html, "perfil")).toContain("hidden");
  });
});
