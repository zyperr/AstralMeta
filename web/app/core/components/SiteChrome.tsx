"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useIsPanel } from "../hooks/useIsPanel";
import { isAuthFlowPath } from "../utils/routes";

interface SiteChromeProps {
  header: ReactNode;
  bottomNav: ReactNode;
  children: ReactNode;
}

/**
 * Marco público. El panel trae su propio encabezado y su propio `#contenido`. `children` conserva
 * su posición en el árbol en ambos casos para que no se vuelva a montar.
 */
export function SiteChrome({ header, bottomNav, children }: SiteChromeProps) {
  const isPanel = useIsPanel();
  // Los flujos de cuenta llevan su propia barra de acción fija abajo (US-24): sin la navegación inferior.
  const isAuthFlow = isAuthFlowPath(usePathname());
  const showBottomNav = !isPanel && !isAuthFlow;

  return (
    <>
      {!isPanel && header}
      <div
        id={isPanel ? undefined : "contenido"}
        className={`flex flex-1 flex-col ${showBottomNav ? "pb-20 sm:pb-0" : ""}`}
      >
        {children}
      </div>
      {showBottomNav && bottomNav}
    </>
  );
}
