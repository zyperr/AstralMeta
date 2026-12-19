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
      <div className="mx-auto flex min-h-[60px] max-w-[1480px] items-center gap-3 px-4 sm:gap-6 md:px-6">
        <Link
          href={ROUTES.home}
          className={`flex shrink-0 items-center gap-2 font-display text-base font-semibold tracking-[-0.01em] text-ivory sm:text-lg ${FOCUS_RING}`}
        >
          <span aria-hidden="true" className="size-[9px] rotate-45 bg-brass" />
          AstralMeta
        </Link>
        <nav aria-label="Principal" className="flex h-[60px] min-w-0 flex-1 items-stretch sm:flex-none">
          <NavLinks />
        </nav>
        {actions && <div className="ml-auto shrink-0">{actions}</div>}
      </div>
    </header>
  );
}
