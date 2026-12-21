import Link from "next/link";
import type { ReactNode } from "react";
import { ROUTES } from "../utils/routes";
import { FOCUS_RING } from "../utils/ui";
import { NavLinks } from "./NavLinks";

interface SiteHeaderProps {
  /** Zona derecha (p. ej. el botón del buscador). La inyecta el layout para que core no dependa de features. */
  actions?: ReactNode;
}

/** Barra de navegación global. No es fija: la barra de filtros de los catálogos queda pegada arriba. */
export function SiteHeader({ actions }: SiteHeaderProps) {
  return (
    <header className="border-b border-line bg-void">
      <div className="mx-auto flex min-h-[60px] max-w-[1480px] flex-wrap items-center gap-x-3 px-4 sm:flex-nowrap sm:gap-6 md:px-6">
        <Link
          href={ROUTES.home}
          className={`flex min-h-14 shrink-0 items-center sm:min-h-0 gap-2 font-display text-base font-semibold tracking-[-0.01em] text-ivory sm:text-lg ${FOCUS_RING}`}
        >
          <span aria-hidden="true" className="size-[9px] rotate-45 bg-brass" />
          AstralMeta
        </Link>
        {/* Desliza en horizontal si no entra. El padding con margen negativo igual deja sitio al anillo de foco, que el overflow recortaría. */}
        <nav
          aria-label="Principal"
          className="order-last -mx-1.5 -my-1.5 flex h-14 w-[calc(100%+0.75rem)] min-w-0 items-stretch overflow-x-auto px-1.5 py-1.5 [scrollbar-width:none] sm:order-none sm:h-[72px] sm:w-auto sm:flex-1"
        >
          <NavLinks />
        </nav>
        {actions && <div className="ml-auto shrink-0">{actions}</div>}
      </div>
    </header>
  );
}
