"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useIsPanel } from "../hooks/useIsPanel";
import { hasOwnActionBar, isAuthFlowPath } from "../utils/routes";

interface SiteChromeProps {
  header: ReactNode;
  /** Barra fina bajo el encabezado, solo en las pantallas del panel. La inyecta el layout para que core no dependa de admin. */
  panelBar: ReactNode;
  bottomNav: ReactNode;
  children: ReactNode;
}

/**
 * Marco del sitio: el mismo encabezado en todas las rutas, incluido el panel, que suma su barra
 * debajo. `children` conserva su posición en el árbol para que no se vuelva a montar.
 */
export function SiteChrome({ header, panelBar, bottomNav, children }: SiteChromeProps) {
  const isPanel = useIsPanel();
  // Los flujos de cuenta llevan su propia barra de acción fija abajo (US-24): sin la navegación inferior.
  // El panel tampoco la lleva: taparía la barra de publicación; en móvil navega con la fila del encabezado.
  const pathname = usePathname();
  const isAuthFlow = isAuthFlowPath(pathname);
  // El selector de "Agregar" y el editor de personajes guardan con su barra fija (L33): una sola abajo.
  const showBottomNav = !isPanel && !isAuthFlow && !hasOwnActionBar(pathname);

  return (
    <>
      {header}
      {isPanel && panelBar}
      <div id="contenido" className={`flex flex-1 flex-col ${showBottomNav ? "pb-20 sm:pb-0" : ""}`}>
        {children}
      </div>
      {showBottomNav && bottomNav}
    </>
  );
}
