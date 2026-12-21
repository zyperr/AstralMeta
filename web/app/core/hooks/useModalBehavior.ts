import { useEffect, useRef, type RefObject } from "react";

interface UseModalBehaviorOptions {
  /** Mientras sea true, el comportamiento de modal está activo. */
  open: boolean;
  /** Se llama al pulsar Escape. */
  onClose: () => void;
  /** Elemento que recibe el foco al abrir. */
  initialFocusRef: RefObject<HTMLElement | null>;
  /** Contenedor del modal; necesario si `trapFocus` es true. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Mantiene el foco con Tab dentro del contenedor. Por defecto false. */
  trapFocus?: boolean;
  /** Selector de los elementos que cuentan para el foco atrapado. */
  focusableSelector?: string;
}

/**
 * Comportamiento común de los modales: mientras están abiertos enfoca un elemento inicial,
 * bloquea el scroll de la página, cierra con Escape y, si se pide, atrapa el foco con Tab.
 * Al cerrarse restaura el scroll y devuelve el foco a quien lo tenía antes de abrir.
 */
export function useModalBehavior({
  open,
  onClose,
  initialFocusRef,
  containerRef,
  trapFocus = false,
  focusableSelector = "input, button:not([disabled])",
}: UseModalBehaviorOptions) {
  // Se guarda el último onClose en un ref para no reiniciar el efecto si cambia de identidad.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    // Se guarda antes de mover el foco, para poder devolvérselo al cerrar.
    const opener = document.activeElement;
    initialFocusRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (!trapFocus || e.key !== "Tab") return;
      const candidates = containerRef?.current?.querySelectorAll<HTMLElement>(focusableSelector);
      if (!candidates) return;
      // Se descartan los elementos ocultos (display:none): focus() sobre ellos no hace nada y el Tab se trabaría.
      const focusables = Array.from(candidates).filter((el) => el.getClientRects().length > 0);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open, trapFocus, focusableSelector, initialFocusRef, containerRef]);
}
