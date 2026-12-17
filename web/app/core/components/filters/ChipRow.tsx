import type { ReactNode } from "react";

/**
 * Fila de chips: por debajo de `menu` corre en una sola línea deslizable. El margen negativo y el
 * padding iguales dejan espacio al anillo de foco, que el overflow recortaría; no cambian la medida.
 */
export const CHIPS =
  "flex flex-wrap gap-2 max-menu:-my-1.5 max-menu:-ml-1.5 max-menu:flex-nowrap max-menu:overflow-x-auto max-menu:py-1.5 max-menu:pl-1.5 max-menu:[scrollbar-width:none]";

/** La fila se extiende hasta el borde de la barra de filtros (que tiene el padding de la página). */
const BLEED = "max-menu:-mr-4 max-menu:pr-4 md:max-menu:-mr-6 md:max-menu:pr-6";

interface ChipRowProps {
  label: string;
  children: ReactNode;
  className?: string;
  /** Desactívalo si la fila comparte línea con otro control a su derecha. */
  bleed?: boolean;
}

export function ChipRow({ label, children, className = "", bleed = true }: ChipRowProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${CHIPS} ${bleed ? BLEED : ""} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
