import { useEffect, useRef, type RefObject } from "react";

/**
 * Cuando `key` cambia (p. ej. los filtros serializados) y el usuario está por debajo del inicio
 * de los resultados, lleva el scroll a ese inicio. El elemento destino debe llevar
 * `scroll-mt-[var(--filter-bar-h,0px)]` para quedar justo debajo de la barra de filtros.
 */
export function useScrollToResults<T extends HTMLElement>(key: string): RefObject<T | null> {
  const ref = useRef<T>(null);
  const previousKey = useRef(key);

  useEffect(() => {
    if (previousKey.current === key) return;
    previousKey.current = key;

    const el = ref.current;
    if (!el) return;

    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (el.getBoundingClientRect().top >= margin - 1) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [key]);

  return ref;
}
