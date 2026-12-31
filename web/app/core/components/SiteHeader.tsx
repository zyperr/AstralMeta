import type { ReactNode } from "react";
import { ROUTES } from "../utils/routes";
import { FOCUS_RING } from "../utils/ui";
import { SiteNav } from "./SiteNav";
import { GuardedLink } from "./UnsavedChanges";

interface SiteHeaderProps {
  /** Zona derecha (buscador y cuenta). La inyecta el layout para que core no dependa de features. */
  actions?: ReactNode;
}

/** Barra de navegación global. No es fija: la barra de filtros de los catálogos queda pegada arriba. */
export function SiteHeader({ actions }: SiteHeaderProps) {
  return (
    <header className="border-b border-line bg-void">
      <div className="mx-auto flex min-h-[60px] max-w-[1480px] flex-wrap items-center gap-x-3 px-4 sm:flex-nowrap sm:gap-4 md:px-6 xl:gap-6">
        <GuardedLink
          href={ROUTES.home}
          className={`flex min-h-14 shrink-0 items-center sm:min-h-0 gap-2 font-display text-base font-semibold tracking-[-0.01em] text-ivory sm:text-lg ${FOCUS_RING}`}
        >
          <span aria-hidden="true" className="size-[9px] rotate-45 bg-brass" />
          AstralMeta
        </GuardedLink>
        <SiteNav />
        {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
