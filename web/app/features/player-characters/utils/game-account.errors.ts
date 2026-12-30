/** Mensajes de error de la API de la cuenta del juego (T4 y T5), en voseo. Solo manda el `codigo`: el texto de la API no se muestra. */

export const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";
export const UNREADABLE =
  "La operación terminó, pero no pudimos leer la respuesta. Actualizá la página para ver el estado.";
const GENERIC = "No pudimos completar la operación. Probá de nuevo en unos minutos.";

/** Mismo tope que la API (T3): una espera mayor a una hora no es creíble. */
const MAX_WAIT_SECONDS = 3600;

/** Segundos de un `Retry-After`; null si falta, no es un entero positivo o supera el tope. */
export function parseRetryAfter(value: string | null): number | null {
  const text = value?.trim() ?? "";
  if (!/^\d+$/.test(text)) return null;
  const seconds = Number(text);
  return seconds > 0 && seconds <= MAX_WAIT_SECONDS ? seconds : null;
}

/** "en 45 segundos", "en 2 minutos"; sin espera conocida, "en unos segundos". */
export function formatWait(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "en unos segundos";
  if (seconds < 60) return seconds === 1 ? "en 1 segundo" : `en ${seconds} segundos`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "en 1 minuto" : `en ${minutes} minutos`;
}

export type GameAction = "link" | "verify" | "sync" | "unlink" | "remove";

export interface FailedResponse {
  status: number | null;
  body: unknown;
  retryAfter: string | null;
}

export interface GameFailure {
  error: string;
  /** `codigo` conocido de la API. */
  codigo?: string;
  /** Segundos de espera (Retry-After), si la API lo dio. */
  retryAfter?: number;
}

const bodyCode = (body: unknown): string | null => {
  const codigo = (body as { codigo?: unknown } | null | undefined)?.codigo;
  return typeof codigo === "string" ? codigo : null;
};

/** Traduce una respuesta fallida. Un 401 (sesión) lo resuelve quien llama, con una redirección. */
export function gameFailure(action: GameAction, res: FailedResponse): GameFailure {
  const { status } = res;
  if (status === null || (status >= 500 && status !== 503)) return { error: UNAVAILABLE };

  const codigo = bodyCode(res.body);
  const wait = parseRetryAfter(res.retryAfter);
  const withWait = (text: (when: string) => string, known?: string): GameFailure => ({
    error: text(formatWait(wait)),
    ...(known && { codigo: known }),
    ...(wait !== null && { retryAfter: wait }),
  });

  if (status === 503) {
    if (codigo !== "enka_no_disponible") return { error: UNAVAILABLE };
    return withWait(
      (when) =>
        action === "sync"
          ? `Enka no respondió. No cambiamos nada: seguís viendo tu última copia. Probá de nuevo ${when}.`
          : `Enka no respondió. No cambiamos nada. Probá de nuevo ${when}.`,
      codigo,
    );
  }

  if (status === 429) {
    return withWait((when) =>
      action === "link"
        ? `Pediste demasiados códigos. Probá de nuevo ${when}.`
        : `Enka pide esperar entre consultas. Probá de nuevo ${when}.`,
    );
  }

  if (status === 400 && action === "link") return { error: "El UID tiene que tener 9 dígitos y no empezar con 0." };

  if (status === 404 && codigo === "uid_no_encontrado") {
    return {
      error:
        action === "sync"
          ? "Enka no encontró tu UID. No cambiamos nada de lo que ya tenías guardado."
          : "Enka no encontró ese UID o no muestra personajes. Revisá el UID y que el juego muestre tus personajes en la vitrina.",
      codigo,
    };
  }

  if (status === 409) {
    switch (codigo) {
      case "cuenta_ya_vinculada":
        return {
          error: action === "link" ? "Ya vinculaste un UID. Desvinculalo para usar otro." : "Tu cuenta ya tiene un UID vinculado.",
          codigo,
        };
      case "sin_codigo":
        return { error: "No tenés un código vigente. Pedí uno nuevo.", codigo };
      case "codigo_no_visible":
        return withWait(
          (when) =>
            `No encontramos el código en tu firma. El cambio puede tardar unos minutos en llegar a Enka: revisá que lo pegaste completo y probá de nuevo ${when}. Tu código sigue vigente.`,
          codigo,
        );
      case "cuenta_no_vinculada":
        return { error: "No tenés un UID vinculado. Vinculalo desde tu cuenta.", codigo };
      case "cuenta_cambio":
        return { error: "Tu vínculo cambió mientras sincronizábamos y no tocamos nada. Probá de nuevo.", codigo };
    }
  }

  return { error: GENERIC };
}
