const GENERIC_MESSAGE = "La API rechazó los datos. Revísalos e inténtalo de nuevo.";
const MAX_MESSAGES = 10;
const MAX_LENGTH = 300;

/** Mensajes de un cuerpo de error de Nest (`message` como texto o lista); nunca vacío. */
export function apiErrorMessages(body: unknown): string[] {
  const message =
    typeof body === "object" && body !== null ? (body as { message?: unknown }).message : undefined;
  const messages = (Array.isArray(message) ? message : [message])
    .filter((item): item is string => typeof item === "string" && item.trim() !== "")
    .slice(0, MAX_MESSAGES)
    .map((item) => item.slice(0, MAX_LENGTH));
  return messages.length > 0 ? messages : [GENERIC_MESSAGE];
}
