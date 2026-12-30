import { type ComponentProps, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as authIcons from "../../features/auth/components/AuthIcons";
import { Notice as AuthNotice } from "../../features/auth/components/Notice";
import * as authUtils from "../../features/auth/utils/auth.utils";
import { MAIN_STAT_SHORT_LABEL as fromBuilds, mainStatShortLabel as labelFromBuilds } from "../../features/characters/utils/character.builds";
import * as formUi from "../utils/form-ui";
import { mainStatShortLabel, MAIN_STAT_SHORT_LABEL } from "../utils/stat-labels";
import { ModalDialog } from "./ModalDialog";
import { Notice } from "./Notice";
import * as status from "./StatusIcons";

describe("Notice compartido: lo que usaban las cuentas sigue igual", () => {
  it("las cuentas importan el mismo componente", () => {
    expect(AuthNotice).toBe(Notice);
  });

  it.each([
    ["error", 'role="alert"', "Error:", "border-error"],
    ["ok", 'role="status"', "Listo:", "border-brass"],
    ["info", 'role="status"', "Aviso:", "border-brass"],
  ] as const)("%s", (tone, role, label, border) => {
    const html = renderToStaticMarkup(createElement(Notice, { tone, id: "n1" } as ComponentProps<typeof Notice>, "Texto"));
    expect(html).toContain(role);
    expect(html).toContain(label);
    expect(html).toContain(border);
    expect(html).toContain('id="n1"');
    expect(html).toContain("Texto");
  });
});

describe("estilos e íconos que pasaron a core", () => {
  it("auth.utils sigue exportando los mismos estilos de botones y campos", () => {
    for (const name of ["PRIMARY_BUTTON", "SECONDARY_BUTTON", "DANGER_BUTTON", "INPUT_CLASS", "LABEL_CLASS", "HINT_CLASS", "LINK_CLASS"] as const) {
      expect(authUtils[name]).toBe(formUi[name]);
    }
    expect(formUi.PRIMARY_BUTTON).toContain("min-h-12");
    expect(formUi.DANGER_BUTTON).toContain("border-error");
    expect(authUtils.ALERT_CLASS).toContain("border-brass");
  });

  it("AuthIcons sigue exportando los íconos de estado", () => {
    for (const name of ["OkIcon", "WarnIcon", "InfoIcon", "ChevronIcon", "Spinner"] as const) {
      expect(authIcons[name]).toBe(status[name]);
    }
    expect(typeof authIcons.GoogleIcon).toBe("function");
    expect(typeof authIcons.KeyIcon).toBe("function");
  });

  it("el indicador de carga solo gira si no se pidió reducir el movimiento", () => {
    expect(renderToStaticMarkup(createElement(status.Spinner))).toContain("motion-safe:animate-spin");
  });

  it("las abreviaturas de stats siguen disponibles desde la feature de personajes", () => {
    expect(fromBuilds).toBe(MAIN_STAT_SHORT_LABEL);
    expect(labelFromBuilds).toBe(mainStatShortLabel);
    expect(mainStatShortLabel("CriticalChanceBase")).toBe("Prob. CRIT");
    expect(mainStatShortLabel("QuantumAddedRatio")).toBe("Daño Cuántico");
    expect(mainStatShortLabel("Desconocida", "Nombre")).toBe("Nombre");
  });
});

describe("ModalDialog", () => {
  const html = (variant: "center" | "sheet") =>
    renderToStaticMarkup(
      createElement(
        ModalDialog,
        {
          open: false,
          onClose: () => {},
          role: "alertdialog",
          labelledBy: "t",
          describedBy: "d",
          variant,
        } as ComponentProps<typeof ModalDialog>,
        createElement("h2", { id: "t" }, "Título"),
      ),
    );

  it("es un <dialog> con su rol y sus textos enlazados", () => {
    const out = html("center");
    expect(out).toContain("<dialog");
    expect(out).toContain('role="alertdialog"');
    expect(out).toContain('aria-labelledby="t"');
    expect(out).toContain('aria-describedby="d"');
  });

  it("la hoja ocupa el 65 % del alto de la pantalla y sube desde abajo", () => {
    const out = html("sheet");
    expect(out).toContain("h-[65dvh]");
    expect(out).toContain("sheet-in");
    expect(out).toContain("mt-auto");
  });
});
