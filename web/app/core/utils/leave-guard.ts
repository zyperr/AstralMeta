import type { ConfirmCopy } from "../components/ConfirmDialog";

export interface LeaveOptions {
  copy?: ConfirmCopy;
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
