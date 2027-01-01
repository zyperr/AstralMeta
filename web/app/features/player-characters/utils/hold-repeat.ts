/**
 * Mantener apretado - o + repite el paso (L50). Sin React: el componente le pasa `step` (que lee lo último y
 * devuelve si se aplicó) y llama a `release` al soltar, salir del botón, cancelar el gesto, perder el foco y
 * desmontar. Un toque aplica un solo paso: el clic que el navegador manda después del toque (`detail > 0`) se
 * ignora; el del teclado (`detail === 0`) aplica uno y no arranca temporizadores.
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
  press: () => void;
  release: () => void;
  click: (detail: number) => void;
}

export const HOLD_DELAY_MS = 400;
export const HOLD_INTERVAL_MS = 100;

export function createHoldRepeat({ step, delay = HOLD_DELAY_MS, interval = HOLD_INTERVAL_MS }: HoldRepeatOptions): HoldRepeat {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const release = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const schedule = (wait: number) => {
    timer = setTimeout(() => {
      timer = null;
      if (step()) schedule(interval);
    }, wait);
  };

  return {
    press() {
      release();
      if (step()) schedule(delay);
    },
    release,
    click(detail) {
      if (detail === 0) step();
    },
  };
}
