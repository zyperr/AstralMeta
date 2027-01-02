"use client";

import { usePathname } from "next/navigation";
import { GuardedLink } from "../../../core/components/UnsavedChanges";
import { FOCUS_RING } from "../../../core/utils/ui";
import { panelNavItems } from "../utils/panel-nav";
import "../styles/panel.css";

/**
 * Barra fina bajo el encabezado del sitio, solo en las pantallas del panel. Los enlaces piden
 * confirmación si hay cambios sin publicar.
 */
export function PanelNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-line bg-hull/60">
      <nav aria-label="Secciones del panel" className="mx-auto flex max-w-[1480px] gap-1 px-4 md:px-6">
        {panelNavItems(pathname).map(({ href, label, active, prefetch }) => (
          <GuardedLink
            key={href}
            href={href}
            prefetch={prefetch}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium ${
              active ? "border-brass text-ivory" : "border-transparent text-mute hover:text-ivory"
            } ${FOCUS_RING}`}
          >
            {label}
          </GuardedLink>
        ))}
      </nav>
    </div>
  );
}
