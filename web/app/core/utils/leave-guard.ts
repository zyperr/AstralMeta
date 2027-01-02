import type { ConfirmCopy } from "../components/ConfirmDialog";

/** Texto propio de una salida. Sin `description`, dice lo que se pierde según la pantalla (`LeaveCopies.lost`). */
export type LeaveCopy = Omit<ConfirmCopy, "description"> & { description?: string };

export interface LeaveOptions {
  copy?: LeaveCopy;
  /** Para acciones que pueden fallar y dejan la pantalla abierta: confirmar no descarta. */
  keepDraft?: boolean;
}

export type PendingLeave = LeaveOptions & { action: () => void };

/**
 * Estado de la confirmación de salida, sin React: los editores con cambios sin publicar, la salida
 * pendiente y qué pasa al confirmar o cancelar. El proveedor solo lo conecta con la pantalla.
 */
export function createLeaveGuard(onPendingChange: (pending: PendingLeave | null) => void) {
  const editors = new Set<() => void>();
  let pending: PendingLeave | null = null;

  const setPending = (next: PendingLeave | null) => {
    pending = next;
    onPendingChange(next);
  };

  return {
    /** Da de alta un editor con cambios; devuelve cómo darlo de baja. */
    register(discard: () => void): () => void {
      editors.add(discard);
      return () => {
        editors.delete(discard);
        if (editors.size === 0) setPending(null);
      };
    },
    hasUnsaved: () => editors.size > 0,
    /** Sin cambios la acción corre enseguida; con cambios queda pendiente de confirmar. */
    request(action: () => void, options?: LeaveOptions): void {
      if (editors.size === 0) action();
      else setPending({ ...options, action });
    },
    /** Confirmar descarta los borradores (salvo `keepDraft`) y corre la acción pedida. */
    confirm(): void {
      const current = pending;
      if (!current) return;
      setPending(null);
      if (!current.keepDraft) editors.forEach((discard) => discard());
      current.action();
    },
    /** Cancelar no toca el borrador ni corre la acción. */
    cancel(): void {
      setPending(null);
    },
  };
}

export type LeaveGuard = ReturnType<typeof createLeaveGuard>;

/** Lo mínimo del evento de `onNavigate` de `next/link`; Next no lo llama con clics modificados. */
export interface NavigateEventLike {
  preventDefault: () => void;
}

/**
 * Para `onNavigate` de un enlace: sin cambios deja navegar; con cambios frena la navegación y
 * pide confirmar. Los clics con Ctrl/Cmd/Shift, el botón del medio y "abrir en pestaña nueva" no
 * llegan acá porque Next ni siquiera los trata como navegación del cliente.
 */
export function guardNavigation(guard: LeaveGuard, event: NavigateEventLike, go: () => void): void {
  if (!guard.hasUnsaved()) return;
  event.preventDefault();
  guard.request(go);
}

/** Los dos textos del aviso de salida de un editor: con cambios, y mientras se está enviando. */
export interface LeaveCopies {
  leave: ConfirmCopy;
  /** Mientras se envía no se sabe si los cambios se guardan: el aviso no puede decir que se pierden. */
  busy: ConfirmCopy;
  /** Lo que se pierde, para una salida con título propio (p. ej. cerrar sesión). Si falta, `leave.description`. */
  lost?: string;
}

/** Los del panel de administración. */
export const PUBLISH_COPIES: LeaveCopies = {
  leave: {
    title: "¿Salir sin publicar?",
    description: "Los cambios de esta pantalla se pierden.",
    confirmLabel: "Salir sin publicar",
    cancelLabel: "Seguir editando",
  },
  busy: {
    title: "¿Salir mientras se publica?",
    description: "Se está publicando. Si salís ahora, puede que se guarde o no.",
    confirmLabel: "Salir igual",
    cancelLabel: "Seguir editando",
  },
  lost: "Vas a perder los cambios sin publicar.",
};

/**
 * El texto que muestra el aviso: el de la salida pedida si lo trae (sin descripción, lo que se pierde en la
 * pantalla registrada) y, mientras se envía, la descripción de "enviando".
 */
export function pickLeaveCopy({
  pending,
  busy,
  copies,
}: {
  pending: PendingLeave | null;
  busy: boolean;
  copies: LeaveCopies;
}): ConfirmCopy {
  const own = pending?.copy;
  const copy: ConfirmCopy = own
    ? { ...own, description: own.description ?? copies.lost ?? copies.leave.description }
    : busy
      ? copies.busy
      : copies.leave;
  return busy ? { ...copy, description: copies.busy.description } : copy;
}
