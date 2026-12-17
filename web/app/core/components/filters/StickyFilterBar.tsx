"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useScrollDirection } from "../../hooks/useScrollDirection";

interface StickyFilterBarProps {
  /** Filtros que solo se muestran dentro de la barra en móvil (p. ej. el PathRail). En escritorio van en su columna. */
  mobileLead?: ReactNode;
  /** Filas de chips y orden. */
  children: ReactNode;
  /** aria-label del contenedor. */
  label?: string;
}

/**
 * Barra de filtros del catálogo, fija arriba al hacer scroll.
 *
 * - z-15: por encima de las cartas en hover (z-10), por debajo del PathRail de escritorio
 *   (z-20, cuyos tooltips se solapan con la barra) y del bottom sheet (z-50).
 * - En reposo ocupa el mismo lugar que antes: el padding se compensa con margen negativo, así
 *   pegada arriba el contenido queda a 20px del borde (como el rail y el aside, `top-5`).
 * - El borde inferior ocupa 1px, por eso pb-[11px] (12px de padding menos el borde).
 * - Solo en móvil se esconde al bajar y reaparece al subir.
 * - El centinela detecta cuándo la barra queda pegada (IntersectionObserver, sin listener de scroll).
 *   Se desplaza con `-top-*` para quedar en la posición de reposo de la barra.
 */
export function StickyFilterBar({
  mobileLead,
  children,
  label = "Filtros del catálogo",
}: StickyFilterBarProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const direction = useScrollDirection();
  const hidden = stuck && direction === "down";

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Publica la altura de la barra para el scroll-margin-top de los resultados.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--filter-bar-h", `${bar.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--filter-bar-h");
    };
  }, []);

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="relative -top-3 h-0 menu:-top-5" />
      <div
        ref={barRef}
        role="group"
        aria-label={label}
        data-stuck={stuck}
        data-hidden={hidden}
        className="sticky top-0 z-15 -mt-3 grid grid-cols-1 gap-2.5 border-b border-transparent pt-3 pb-[11px] transition-[translate,background-color,border-color] duration-200 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-[-1px] after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent after:opacity-0 after:transition-opacity after:duration-200 data-[stuck=true]:border-line data-[stuck=true]:bg-void data-[stuck=true]:after:opacity-100 motion-reduce:transition-none motion-reduce:after:transition-none max-menu:-mx-4 max-menu:px-4 max-menu:data-[hidden=true]:-translate-y-full max-menu:data-[hidden=true]:has-focus-visible:translate-y-0 menu:-mt-5 menu:pt-5 md:max-menu:-mx-6 md:max-menu:px-6"
      >
        {mobileLead && <div className="menu:hidden">{mobileLead}</div>}
        <div className="grid grid-cols-1 gap-3 max-menu:gap-2.5">{children}</div>
      </div>
    </>
  );
}
