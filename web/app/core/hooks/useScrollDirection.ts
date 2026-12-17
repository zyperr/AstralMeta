import { useEffect, useState } from "react";

export type ScrollDirection = "up" | "down";

/** Movimientos menores a esto (px) se ignoran para no parpadear con el temblor del dedo. */
const THRESHOLD = 8;

/**
 * Dirección del último scroll vertical de la ventana. Agenda un solo requestAnimationFrame
 * por frame y solo actualiza el estado cuando la dirección cambia, no en cada evento.
 */
export function useScrollDirection(): ScrollDirection {
  const [direction, setDirection] = useState<ScrollDirection>("up");

  useEffect(() => {
    let lastY = window.scrollY;
    let current: ScrollDirection = "up";
    let frame = 0;

    const update = () => {
      frame = 0;
      // En iOS el rebote puede dar valores negativos.
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      if (Math.abs(delta) < THRESHOLD) return;
      lastY = y;
      const next: ScrollDirection = delta > 0 ? "down" : "up";
      if (next !== current) {
        current = next;
        setDirection(next);
      }
    };

    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  return direction;
}
