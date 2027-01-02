"use client";

import { useEffect, useState } from "react";
import { keyboardInset } from "../utils/keyboard-inset";

/**
 * Cuánto tapa el teclado en pantalla (y cuánto alto queda a la vista) mientras `active`. Sirve para un
 * diálogo pegado abajo en el móvil: sin esto queda detrás del teclado y el botón "Listo" no se alcanza.
 * Es null sin teclado, en escritorio y mientras no esté activo.
 */
export function useKeyboardInset(active: boolean): { bottom: number; height: number } | null {
  const [inset, setInset] = useState<{ bottom: number; height: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const update = () => {
      const next = keyboardInset({
        layoutHeight: window.innerHeight,
        visualHeight: viewport.height,
        visualOffsetTop: viewport.offsetTop,
        scale: viewport.scale,
      });
      setInset((current) =>
        next.bottom === 0 ? null : current && current.bottom === next.bottom && current.height === next.height ? current : next,
      );
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      setInset(null);
    };
  }, [active]);

  return inset;
}
