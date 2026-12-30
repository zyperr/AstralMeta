/** Avisa al encabezado que la sesión cambió (p. ej. el nombre de usuario) para que la vuelva a leer. */
export const SESSION_CHANGED_EVENT = "astralmeta:sesion";

/** Dispara el aviso; `target` solo cambia en los tests. */
export function notifySessionChanged(target: EventTarget = window): void {
  target.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

/** `true` en el momento en que una acción pasa de pendiente a terminada (con éxito o no). */
export const finishedPending = (before: boolean, now: boolean): boolean => before && !now;
