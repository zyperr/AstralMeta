/**
 * Mantener apretado - o + repite el paso (L50). Sin React: el componente le pasa `step` (que lee lo último y
 * devuelve si se aplicó) y avisa de cada evento del puntero y del clic.
 *
 * - Mouse: apretar aplica el primer paso en el momento y repite si se mantiene.
 * - Dedo y lápiz: apoyar no cambia nada (puede ser el comienzo de un deslizamiento). Soltar antes de la espera aplica un
 *   paso (un toque); mantener aplica el primero al cumplirse la espera y repite; si el navegador cancela el gesto
 *   antes de la espera (`release`), no se aplica nada.
 * - El clic que el navegador manda después de un gesto de puntero no suma otro paso, llegue con `detail` 0 (lector de
 *   pantalla) o mayor. Lo decide una marca "el gesto ya aplicó": se borra al usarla, al salir o cancelar con el botón
 *   apretado, al apretar de nuevo y a los `CLICK_WINDOW_MS` de soltar, para que no se trague un clic legítimo posterior.
 * - Un clic sin gesto de puntero (teclado, clic virtual): un paso.
 */

interface HoldRepeatOptions {
  /** Aplica un paso y dice si se aplicó; false (extremo o tope) frena la repetición. */
  step: () => boolean;
  /** Espera antes de la primera repetición, en ms. */
  delay?: number;
  /** Entre repeticiones, en ms. */
  interval?: number;
}

export interface HoldRepeat {
  /** `pointerdown` con el tipo de puntero (`mouse`, `touch` o `pen`). */
  press: (pointerType?: string) => void;
  /** `pointerup`: termina el gesto. Un toque de dedo o lápiz aplica aquí su paso. */
  up: () => void;
  /** Salir del botón, cancelar el gesto, perder el foco o desmontar: corta todo sin aplicar nada. */
  release: () => void;
  click: () => void;
}

export const HOLD_DELAY_MS = 400;
export const HOLD_INTERVAL_MS = 100;
/** Hasta cuándo, tras soltar, un clic se considera parte del mismo gesto. */
export const CLICK_WINDOW_MS = 1000;

export function createHoldRepeat({ step, delay = HOLD_DELAY_MS, interval = HOLD_INTERVAL_MS }: HoldRepeatOptions): HoldRepeat {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pressed = false;
  let immediate = true;
  // El gesto de puntero ya aplicó (o decidió no aplicar) el paso: el clic que sigue no suma otro.
  let handled = false;
  let upAt: number | null = null;
  // Dedo o lápiz apoyado que todavía no cumplió la espera: soltar ahora es un toque.
  let waiting = false;

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    waiting = false;
  };

  const schedule = (wait: number) => {
    timer = setTimeout(() => {
      timer = null;
      waiting = false;
      if (step()) schedule(interval);
    }, wait);
  };

  return {
    press(pointerType = "mouse") {
      clearTimer();
      pressed = true;
      handled = true;
      upAt = null;
      immediate = pointerType === "mouse";
      if (immediate) {
        if (step()) schedule(delay);
      } else {
        // El primer paso llega con la espera: si el gesto se cancela antes, no se aplicó nada.
        schedule(delay);
        waiting = true;
      }
    },
    up() {
      if (!pressed) return;
      const tap = waiting;
      clearTimer();
      pressed = false;
      upAt = Date.now();
      if (tap) step();
    },
    release() {
      clearTimer();
      // Después de soltar, el pointerleave del dedo llega antes del clic: no borra la marca.
      if (!pressed) return;
      pressed = false;
      handled = false;
    },
    click() {
      const sameGesture = handled && (pressed || (upAt !== null && Date.now() - upAt <= CLICK_WINDOW_MS));
      handled = false;
      upAt = null;
      if (!sameGesture) step();
    },
  };
}

/** Lo que se sigue frenando después de soltar: el navegador manda el menú contextual al soltar o al cancelar el toque. */
export const HOLD_GUARD_GRACE_MS = 700;

export interface HoldGuard {
  start: () => void;
  end: () => void;
  dispose: () => void;
}

const GUARDED_EVENTS = ["contextmenu", "selectstart"] as const;

/**
 * Mientras un - o + está apretado (y un rato después de soltarlo), frena en toda la página el menú contextual y el
 * inicio de selección de texto (L53). El `onContextMenu` del botón solo alcanza si el evento cae en ese botón: un
 * toque largo puede mandarlo a otro elemento, a un texto vecino que el navegador selecciona o llegar después de
 * soltar. En captura y sobre `document`, no depende de dónde caiga.
 */
export function createHoldGuard(target: EventTarget): HoldGuard {
  let attached = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = (event: Event) => event.preventDefault();

  const detach = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (!attached) return;
    attached = false;
    for (const type of GUARDED_EVENTS) target.removeEventListener(type, stop, { capture: true });
  };

  return {
    start() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (attached) return;
      attached = true;
      for (const type of GUARDED_EVENTS) target.addEventListener(type, stop, { capture: true });
    },
    end() {
      if (!attached) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(detach, HOLD_GUARD_GRACE_MS);
    },
    dispose: detach,
  };
}
