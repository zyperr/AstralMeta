import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const app = join(__dirname, "../..");
const read = (path: string) => readFileSync(join(app, path), "utf8");

describe("cada salida del encabezado pasa por la confirmación", () => {
  it.each([
    ["logo del encabezado", "core/components/SiteHeader.tsx"],
    ["enlaces del encabezado", "core/components/NavLinks.tsx"],
    ["navegación móvil", "core/components/BottomNav.tsx"],
    ["resultados del buscador", "features/search/components/SearchDialog.tsx"],
    ["menú de la cuenta", "features/auth/components/AccountMenu.tsx"],
    ["barra del panel", "features/admin/components/PanelNav.tsx"],
  ])("%s usa GuardedLink", (_name, file) => {
    const source = read(file);
    expect(source).toContain("GuardedLink");
    expect(source).not.toMatch(/import Link from "next\/link"/);
  });

  it("el buscador (Enter) y Cerrar sesión piden confirmar la salida", () => {
    expect(read("features/search/components/SearchDialog.tsx")).toMatch(/confirmLeave\(\(\) => router\.push/);
    expect(read("features/auth/components/AccountMenu.tsx")).toMatch(/keepDraft: true/);
  });

  it("core no importa de features", () => {
    for (const file of [
      "core/components/UnsavedChanges.tsx",
      "core/components/ConfirmDialog.tsx",
      "core/components/SiteChrome.tsx",
      "core/utils/leave-guard.ts",
    ]) {
      expect(read(file)).not.toMatch(/from "\.\.\/\.\.\/features|from "\.\.\/\.\.\/\.\.\/features/);
    }
  });

  it("PanelHeader ya no existe", () => {
    expect(() => read("features/admin/components/PanelHeader.tsx")).toThrow();
  });
});
