import type { PublishResult } from "../interfaces/publish.interface";

export const PATCH_MAX_LENGTH = 10;

const PATCH_PATTERN = /^\d+\.\d+$/;

export type PublishState = "Cambios sin publicar" | "Sin publicar" | "Todo publicado";

export interface PublishNotice {
  tone: "ok" | "error";
  text: string;
  action?: "login" | "reload";
}

export type PublishPlan =
  | { step: "skip" }
  | { step: "error"; field: "editor" | "patch"; text: string }
  | { step: "confirm-clear" }
  | { step: "send" };

/** El teclado decimal del móvil suele escribir coma. */
export function normalizePatch(patch: string): string {
  return patch.trim().replace(",", ".");
}

export function patchError(patch: string, isEmpty: boolean): string | null {
  if (isEmpty) return null;
  const value = normalizePatch(patch);
  if (!value) return "Indica el parche antes de publicar, por ejemplo 3.8.";
  if (value.length > PATCH_MAX_LENGTH || !PATCH_PATTERN.test(value)) {
    return "El parche debe tener el formato 3.8.";
  }
  return null;
}

/** `isEmpty` se refiere a lo publicado, no al borrador. */
export function publishState({ dirty, isEmpty }: { dirty: boolean; isEmpty: boolean }): PublishState {
  if (dirty) return "Cambios sin publicar";
  return isEmpty ? "Sin publicar" : "Todo publicado";
}

function joinMessages(messages: string[]): string {
  return messages
    .map((message) => message.trim())
    .filter(Boolean)
    .map((message) => (/[.!?]$/.test(message) ? message : `${message}.`))
    .join(" ");
}

export function publishNotice(result: PublishResult, wasCleared: boolean): PublishNotice {
  switch (result.status) {
    case "published":
      return {
        tone: "ok",
        text: wasCleared ? "Borrado. Ya no se ve en la web." : "Publicado. Ya se ve en la web.",
      };
    case "expired":
      return {
        tone: "error",
        text: "Tu sesión venció. Tus cambios siguen aquí: inicia sesión en otra pestaña y vuelve a publicar.",
        action: "login",
      };
    case "forbidden":
      return {
        tone: "error",
        text: "Tu cuenta ya no tiene permisos de administrador. No se publicó nada; tus cambios siguen aquí.",
      };
    case "conflict":
      return {
        tone: "error",
        text: "Este contenido cambió desde que lo abriste. No se publicó nada para no pisar esa versión.",
        action: "reload",
      };
    case "invalid":
      return {
        tone: "error",
        text:
          joinMessages(result.messages) ||
          "No se pudo publicar porque el servicio rechazó los datos. Tus cambios siguen aquí.",
      };
    case "unavailable":
      return {
        tone: "error",
        text: "El servicio no está disponible. Tus cambios siguen aquí: inténtalo de nuevo en unos minutos.",
      };
    case "uncertain":
      return {
        tone: "error",
        text: "No recibimos respuesta del servicio y no sabemos si se publicó. Tus cambios siguen aquí: vuelve a publicar para comprobarlo.",
      };
  }
}

/** Serialización con las claves ordenadas: su orden no cuenta como cambio. */
function serialize(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item,
  );
}

export function isSameDraft(a: unknown, b: unknown): boolean {
  return serialize(a) === serialize(b);
}

/** El parche de un contenido vacío no se guarda, así que ahí no cuenta como cambio. */
export function hasChanges<D extends { patch: string }>({
  draft,
  published,
  draftEmpty,
  publishedEmpty,
}: {
  draft: D;
  published: D;
  draftEmpty: boolean;
  publishedEmpty: boolean;
}): boolean {
  if (draftEmpty && publishedEmpty) {
    return !isSameDraft({ ...draft, patch: "" }, { ...published, patch: "" });
  }
  return !isSameDraft(draft, published);
}

/** Borrador que queda tras publicar `sent`: si se siguió escribiendo, gana lo escrito. */
export function settleDraft<D>(current: D, sent: D, clean: (draft: D) => D): D {
  return isSameDraft(clean(current), sent) ? sent : current;
}

export function planPublish(input: {
  dirty: boolean;
  validationError: string | null;
  patch: string;
  isEmpty: boolean;
  publishedEmpty: boolean;
}): PublishPlan {
  if (!input.dirty) return { step: "skip" };
  if (input.validationError) return { step: "error", field: "editor", text: input.validationError };
  const invalidPatch = patchError(input.patch, input.isEmpty);
  if (invalidPatch) return { step: "error", field: "patch", text: invalidPatch };
  if (input.isEmpty && !input.publishedEmpty) return { step: "confirm-clear" };
  return { step: "send" };
}

/**
 * Qué hace el botón de vaciar. No se ofrece si nunca se publicó nada: ahí vaciar y descartar son
 * lo mismo. Con cambios sin publicar se confirma, porque descartar no los recupera.
 */
export function clearStep(input: {
  dirty: boolean;
  isEmpty: boolean;
  publishedEmpty: boolean;
}): "none" | "confirm" | "clear" {
  if (input.isEmpty || input.publishedEmpty) return "none";
  return input.dirty ? "confirm" : "clear";
}
