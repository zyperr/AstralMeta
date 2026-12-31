import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/admin" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { UnsavedChangesProvider } from "../../../core/components/UnsavedChanges";
import { PanelNav } from "./PanelNav";

const render = (pathname: string) => {
  nav.pathname = pathname;
  return renderToStaticMarkup(createElement(UnsavedChangesProvider, null, createElement(PanelNav)));
};

const link = (html: string, label: string) =>
  new RegExp(`<a[^>]*>${label}</a>`).exec(html)?.[0] ?? "";

describe("barra del panel", () => {
  it("tiene su propia etiqueta y los dos enlaces", () => {
    const html = render("/admin");
    expect(html).toContain('<nav aria-label="Secciones del panel"');
    expect(html).not.toContain('aria-label="Principal"');
    expect(link(html, "Contenido")).toContain('href="/admin"');
    expect(link(html, "Tier list")).toContain('href="/admin/tier-list"');
  });

  it("marca con aria-current solo la pantalla activa", () => {
    const content = render("/admin/personajes/1102");
    expect(link(content, "Contenido")).toContain('aria-current="page"');
    expect(link(content, "Tier list")).not.toContain("aria-current");

    const tiers = render("/admin/tier-list");
    expect(link(tiers, "Tier list")).toContain('aria-current="page"');
    expect(link(tiers, "Contenido")).not.toContain("aria-current");
  });

  it("los enlaces miden al menos 44 px", () => {
    expect(link(render("/admin"), "Contenido")).toContain("min-h-11");
  });
});
