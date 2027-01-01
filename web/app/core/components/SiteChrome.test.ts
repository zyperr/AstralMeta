import { type ComponentProps, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ panel: false, pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => state.pathname,
  useSelectedLayoutSegments: () => (state.panel ? ["admin", "(panel)"] : []),
}));

import { SiteChrome } from "./SiteChrome";

const render = (panel: boolean, pathname = "/") => {
  state.panel = panel;
  state.pathname = pathname;
  return renderToStaticMarkup(
    createElement(
      SiteChrome,
      {
        header: createElement("header", null, "ENCABEZADO"),
        panelBar: createElement("nav", null, "BARRA-PANEL"),
        bottomNav: createElement("nav", null, "NAV-INFERIOR"),
      } as unknown as ComponentProps<typeof SiteChrome>,
      createElement("main", null, "PAGINA"),
    ),
  );
};

describe("marco del sitio", () => {
  it("en el panel: el mismo encabezado, la barra fina, un solo #contenido y sin navegación inferior", () => {
    const html = render(true, "/admin");
    expect(html).toContain("ENCABEZADO");
    expect(html).toContain("BARRA-PANEL");
    expect(html.match(/id="contenido"/g)).toHaveLength(1);
    expect(html).not.toContain("NAV-INFERIOR");
    expect(html.indexOf("BARRA-PANEL")).toBeGreaterThan(html.indexOf("ENCABEZADO"));
    expect(html.indexOf("BARRA-PANEL")).toBeLessThan(html.indexOf('id="contenido"'));
  });

  it("fuera del panel: sin barra, con navegación inferior y espacio para ella", () => {
    const html = render(false, "/characters");
    expect(html).toContain("ENCABEZADO");
    expect(html).not.toContain("BARRA-PANEL");
    expect(html).toContain("NAV-INFERIOR");
    expect(html).toContain("pb-20");
    expect(html.match(/id="contenido"/g)).toHaveLength(1);
  });

  it("los flujos de cuenta siguen sin navegación inferior", () => {
    const html = render(false, "/ingresar");
    expect(html).toContain("ENCABEZADO");
    expect(html).not.toContain("NAV-INFERIOR");
  });

  it.each(["/mis-personajes/agregar", "/mis-personajes/1102/editar"])("%s lleva su propia barra: sin navegación inferior ni espacio para ella", (path) => {
    const html = render(false, path);
    expect(html).toContain("ENCABEZADO");
    expect(html).not.toContain("NAV-INFERIOR");
    expect(html).not.toContain("pb-20");
  });

  it.each(["/mis-personajes", "/mis-personajes/1102"])("%s conserva la navegación inferior", (path) => {
    const html = render(false, path);
    expect(html).toContain("NAV-INFERIOR");
    expect(html).toContain("pb-20");
  });
});
