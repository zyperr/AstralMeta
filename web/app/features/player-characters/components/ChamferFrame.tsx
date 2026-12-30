import type { CSSProperties, ReactNode } from "react";

interface ChamferFrameProps {
  children: ReactNode;
  className?: string;
  /** El borde pasa a latón con el mouse encima (tarjetas que son enlaces). */
  interactive?: boolean;
  /** Corte de las esquinas en px. */
  cut?: number;
}

/**
 * Caja con borde y esquinas cortadas. El borde son dos capas debajo del contenido: así el anillo de foco
 * de un enlace o botón de adentro no queda recortado por el `clip-path`.
 */
export function ChamferFrame({ children, className = "", interactive = false, cut = 12 }: ChamferFrameProps) {
  return (
    <div
      style={{ "--cut": `${cut}px` } as CSSProperties}
      className={`group relative isolate ${className}`}
    >
      <span
        aria-hidden="true"
        className={`chamfer absolute inset-0 -z-10 bg-line-strong ${interactive ? "transition-colors group-hover:bg-brass" : ""}`}
      />
      <span aria-hidden="true" className="chamfer absolute inset-px -z-10 bg-hull" />
      {children}
    </div>
  );
}
