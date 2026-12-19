import type { CSSProperties, ReactNode } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";

interface TreeDisclosureProps {
  label: string;
  count: number;
  /** Los `<li>` del árbol. */
  children: ReactNode;
  className?: string;
  /** Distancia en px desde el borde superior de cada ítem hasta el centro de su primera línea. */
  rowCenter?: number;
}

/**
 * Menú plegable en forma de árbol (cerrado por defecto) con `<details>` nativo, sin JavaScript
 * de cliente. Al abrirse muestra los ítems con una línea vertical y un conector horizontal por
 * ítem (el último corta la línea, como └─). Las listas largas se desplazan dentro del menú.
 */
export function TreeDisclosure({
  label,
  count,
  children,
  className = "",
  rowCenter = 14,
}: TreeDisclosureProps) {
  return (
    <details className={`group min-w-0 ${className}`}>
      <summary
        className={`flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-sm text-mute select-none hover:text-ivory [&::-webkit-details-marker]:hidden ${FOCUS_RING}`}
      >
        <span
          aria-hidden="true"
          className="inline-block w-3 text-center motion-safe:transition-transform group-open:rotate-90"
        >
          ▸
        </span>
        <span>{label}</span>
        <span className="font-mono">({count})</span>
      </summary>
      <ul
        tabIndex={count > 8 ? 0 : undefined}
        aria-label={count > 8 ? label : undefined}
        style={{ "--row-center": `${rowCenter}px` } as CSSProperties}
        className={`ml-[5px] max-h-56 overflow-y-auto overscroll-contain ${count > 8 ? FOCUS_RING : ""} *:relative *:py-1 *:pl-4 *:before:absolute *:before:top-0 *:before:left-0 *:before:h-full *:before:w-px *:before:bg-line *:after:absolute *:after:top-(--row-center) *:after:left-0 *:after:h-px *:after:w-2.5 *:after:bg-line *:last:before:h-(--row-center)`}
      >
        {children}
      </ul>
    </details>
  );
}
