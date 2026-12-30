"use client";

import { usePathname } from "next/navigation";
import { isAuthFlowPath } from "../utils/routes";
import { NavLinks } from "./NavLinks";

/**
 * Navegación principal. En móvil es una fila deslizable bajo el logo; en /ingresar, /registro y
 * /recuperar se esconde (logo + "Volver" de la barra del flujo) para dejar lugar al formulario (US-24).
 */
export function SiteNav() {
  const hiddenOnMobile = isAuthFlowPath(usePathname());

  return (
    // Desliza en horizontal si no entra. El padding con margen negativo igual deja sitio al anillo de foco, que el overflow recortaría.
    <nav
      aria-label="Principal"
      className={`order-last -mx-1.5 -my-1.5 h-14 w-[calc(100%+0.75rem)] min-w-0 items-stretch overflow-x-auto px-1.5 py-1.5 [scrollbar-width:none] sm:order-none sm:flex sm:h-[72px] sm:w-auto sm:flex-1 ${
        hiddenOnMobile ? "hidden" : "flex"
      }`}
    >
      <NavLinks />
    </nav>
  );
}
