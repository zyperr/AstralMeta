import { describe, expect, it } from "vitest";
import { panelNavItems } from "./panel-nav";

const active = (pathname: string) => panelNavItems(pathname).filter((item) => item.active).map((item) => item.label);

describe("barra del panel: enlace activo", () => {
  it.each([
    ["/admin", ["Contenido"]],
    ["/admin/personajes/1102", ["Contenido"]],
    ["/admin/tier-list", ["Tier list"]],
    ["/admin/otra", []],
  ])("%s", (pathname, labels) => {
    expect(active(pathname)).toEqual(labels);
  });

  it("apunta a las dos pantallas y no precarga la tier list", () => {
    expect(panelNavItems("/admin").map(({ href, label, prefetch }) => [href, label, prefetch])).toEqual([
      ["/admin", "Contenido", undefined],
      ["/admin/tier-list", "Tier list", false],
    ]);
  });
});
