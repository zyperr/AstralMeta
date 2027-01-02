import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("../actions/auth.actions", () => ({ logoutAction: vi.fn() }));

import { UnsavedChangesProvider } from "../../../core/components/UnsavedChanges";
import { LOGOUT_COPY, UserMenu } from "./AccountMenu";

const render = (role: "user" | "admin", username: string | null = "nadia") =>
  renderToStaticMarkup(
    createElement(
      UnsavedChangesProvider,
      null,
      createElement(UserMenu, {
        pathname: "/",
        user: { email: "nadia@correo.com", role, username, borradoProgramadoPara: null },
      }),
    ),
  );

const button = (html: string) => /<button[^>]*aria-expanded[^>]*>[\s\S]*?<\/button>/.exec(html)?.[0] ?? "";
const text = (html: string) => html.replace(/<[^>]*>/g, "");

describe("botón de la cuenta", () => {
  it("el administrador ve fondo latón suave, escudo y la etiqueta visible «Admin»", () => {
    const html = button(render("admin"));
    expect(html).toContain("bg-brass/15");
    expect(html).toContain('data-icon="shield"');
    expect(html).toMatch(/>Admin</);
    expect(html).toContain("min-h-11");
  });

  it("el nombre accesible incluye «Admin» y el nombre de la cuenta", () => {
    const name = text(button(render("admin")));
    expect(name).toContain("Admin");
    expect(name).toContain("nadia");
    expect(name).toContain("menú de la cuenta");
  });

  it("una cuenta sin nombre de usuario muestra el correo", () => {
    expect(text(button(render("admin", null)))).toContain("nadia@correo.com");
  });

  it("el usuario común queda como antes: sin fondo, sin escudo y sin «Admin»", () => {
    const html = button(render("user"));
    expect(html).not.toContain("bg-brass/15");
    expect(html).not.toContain("shield");
    expect(text(html)).not.toContain("Admin");
    expect(html).toContain("max-w-[11rem]");
    expect(html).toContain("size-[7px] shrink-0 rotate-45 bg-brass");
  });
});

describe("aviso de cerrar sesión con cambios (JD-A-004)", () => {
  it("no trae descripción propia: dice lo que se pierde según la pantalla (guardar o publicar)", () => {
    expect(LOGOUT_COPY).toEqual({ title: "¿Cerrar sesión?", confirmLabel: "Cerrar sesión", cancelLabel: "Cancelar" });
    expect(JSON.stringify(LOGOUT_COPY)).not.toContain("publicar");
  });
});
