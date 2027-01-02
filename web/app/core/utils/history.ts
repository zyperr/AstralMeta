/**
 * Historial de deshacer y rehacer, genérico y sin nada propio de ninguna pantalla. Son dos pilas LIFO: en
 * `past` cada entrada guarda el estado de ANTES de un cambio y una descripción corta; deshacer saca la
 * última, devuelve ese estado y anota en `future` el estado de donde se venía, para poder rehacerlo.
 * Como se deshace en orden, nunca se pisa algo posterior. Las funciones son puras: devuelven un
 * historial nuevo.
 *
 * Uso (con `useHistory`, en `core/hooks`):
 *
 *   const history = useHistory<Estado>();
 *   // antes de aplicar un cambio, guardá el estado actual y decí qué se hace (vacía lo rehacible):
 *   history.push(estadoActual, "quitar 3 conos");
 *   // entradas seguidas con la misma clave se juntan en una (p. ej. escribir una nota):
 *   history.push(estadoActual, "nota de X", { key: "nota:X:1" });
 *   // deshacer / rehacer reciben el estado de ahora y devuelven el que hay que aplicar, o null:
 *   const entry = history.undo(estadoActual);
 *   if (entry) aplicar(entry.state);
 *   // `history.nextLabel` / `history.redoLabel` dicen qué se va a deshacer o rehacer; `history.clear()` vacía todo.
 *
 * Memoria: como mucho `HISTORY_LIMIT` entradas entre las dos pilas (se descarta la más vieja). Cada entrada
 * es una referencia al estado, nunca una copia: guardá estados inmutables, que comparten lo que no cambió.
 *
 * Si algo se envía a un servidor mientras se sigue editando, `beginEra()` al empezar el envío y
 * `dropBeforeEra(era)` al confirmarse descartan, en las dos pilas, lo anterior al envío (que ya no
 * describe lo publicado) y conservan lo editado después.
 */

/** Cuántas entradas se guardan entre las dos pilas; al pasarlo se descarta la más vieja. */
export const HISTORY_LIMIT = 50;

export interface HistoryEntry<S> {
  /** El estado al que se vuelve al aplicar esta entrada (deshaciendo o rehaciendo). */
  state: S;
  /** Qué cambio es; vale en los dos sentidos ("deshacer X" / "rehacer X"). */
  label: string;
  key: string | null;
  /** La era en que se hizo el cambio. */
  era: number;
}

export interface History<S> {
  /** Lo que se puede deshacer, de la más vieja a la más nueva. */
  past: readonly HistoryEntry<S>[];
  /** Lo que se puede rehacer, de la más vieja a la más nueva (la última es la próxima). */
  future: readonly HistoryEntry<S>[];
  era: number;
}

export function createHistory<S>(): History<S> {
  return { past: [], future: [], era: 0 };
}

/** Cuántas entradas hay entre las dos pilas. */
export function historySize<S>(history: History<S>): number {
  return history.past.length + history.future.length;
}

/** Qué se deshace con la próxima llamada a `undoHistory`, o null si no hay nada. */
export function peekHistory<S>(history: History<S>): { label: string } | null {
  const last = history.past.at(-1);
  return last ? { label: last.label } : null;
}

/** Qué se rehace con la próxima llamada a `redoHistory`, o null si no hay nada. */
export function peekRedo<S>(history: History<S>): { label: string } | null {
  const last = history.future.at(-1);
  return last ? { label: last.label } : null;
}

/**
 * Anota el estado de antes de un cambio y vacía lo rehacible. Con `key`, si la entrada de arriba es de la
 * misma era y tiene la misma clave, no se agrega otra: se queda con el estado más viejo (el de antes de la
 * primera) y el texto nuevo.
 */
export function pushHistory<S>(
  history: History<S>,
  state: S,
  label: string,
  options: { key?: string; limit?: number } = {},
): History<S> {
  const { key = null, limit = HISTORY_LIMIT } = options;
  const last = history.past.at(-1);
  if (key !== null && last && last.key === key && last.era === history.era) {
    return { ...history, past: [...history.past.slice(0, -1), { ...last, label }], future: [] };
  }
  const past = [...history.past, { state, label, key, era: history.era }];
  return { ...history, past: past.slice(-Math.max(1, limit)), future: [] };
}

/**
 * Saca la última entrada: devuelve el estado anterior y su descripción, y pasa `current` (el estado de
 * ahora) a lo rehacible. Null si no hay nada que deshacer.
 */
export function undoHistory<S>(
  history: History<S>,
  current: S,
): { history: History<S>; state: S; label: string } | null {
  const last = history.past.at(-1);
  if (!last) return null;
  // La entrada pierde la clave: lo que se escriba después no se junta con algo ya deshecho.
  const redo: HistoryEntry<S> = { state: current, label: last.label, key: null, era: last.era };
  return {
    history: { ...history, past: history.past.slice(0, -1), future: [...history.future, redo] },
    state: last.state,
    label: last.label,
  };
}

/** Lo inverso de `undoHistory`: vuelve a aplicar lo último que se deshizo. Null si no hay nada que rehacer. */
export function redoHistory<S>(
  history: History<S>,
  current: S,
): { history: History<S>; state: S; label: string } | null {
  const next = history.future.at(-1);
  if (!next) return null;
  const undo: HistoryEntry<S> = { state: current, label: next.label, key: null, era: next.era };
  return {
    history: { ...history, past: [...history.past, undo], future: history.future.slice(0, -1) },
    state: next.state,
    label: next.label,
  };
}

/** Vacía las dos pilas. La era sigue: un corte abierto (`beginEra`) no se pierde. */
export function clearHistory<S>(history: History<S>): History<S> {
  return { ...history, past: [], future: [] };
}

/** Abre una era nueva: lo que entre desde ahora no se junta con lo anterior y se puede separar de ello. */
export function beginEra<S>(history: History<S>): History<S> {
  return { ...history, era: history.era + 1 };
}

/** Descarta, en las dos pilas, las entradas de eras anteriores a `era`. */
export function dropBeforeEra<S>(history: History<S>, era: number): History<S> {
  return {
    ...history,
    past: history.past.filter((entry) => entry.era >= era),
    future: history.future.filter((entry) => entry.era >= era),
  };
}
