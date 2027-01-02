/** Diferencia mínima, en píxeles, para tomar el achique del viewport visual como un teclado en pantalla. */
const KEYBOARD_MIN = 120;

/**
 * Cuánto tapa el teclado en pantalla de un móvil y cuánto alto queda a la vista. Un diálogo pegado abajo
 * queda detrás del teclado si no se lo levanta; con el viewport visual se sabe cuánto. El zoom por pellizco
 * también achica el viewport visual, pero no tapa nada: con `scale` distinto de 1 no se corre nada.
 */
export function keyboardInset(input: {
  layoutHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
  scale: number;
}): { bottom: number; height: number } {
  const none = { bottom: 0, height: input.layoutHeight };
  if (Math.abs(input.scale - 1) > 0.01) return none;
  const covered = Math.max(0, input.layoutHeight - input.visualHeight - input.visualOffsetTop);
  if (input.layoutHeight - input.visualHeight < KEYBOARD_MIN) return none;
  return { bottom: Math.round(covered), height: Math.round(input.visualHeight) };
}
