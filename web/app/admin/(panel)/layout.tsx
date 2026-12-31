import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { template: "%s | Panel AstralMeta", default: "Panel AstralMeta" },
};

// El encabezado, la barra del panel y la confirmación de cambios sin publicar los pone el layout raíz.
// NO es un control de acceso: cada página y Server Action verifica la sesión por su cuenta.
export default function PanelLayout({ children }: { children: ReactNode }) {
  return children;
}
