/** Lo mínimo de un evento de teclado que hace falta para reconocer el atajo. */
export interface UndoKeyInfo {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface UndoShortcutContext {
  /** El foco está en un campo de texto: ahí Ctrl+Z deshace el propio texto. */
  editableTarget: boolean;
  /** Hay un diálogo modal abierto. */
  dialogOpen: boolean;
}

/**
 * Qué pide el teclado: Ctrl+Z / Cmd+Z deshace; Ctrl+Shift+Z / Cmd+Shift+Z y Ctrl+Y rehacen (Cmd+Y no: en
 * el Mac es el historial del navegador). Nada en campos de texto ni con un diálogo modal abierto.
 */
export function historyShortcut(event: UndoKeyInfo, context: UndoShortcutContext): "undo" | "redo" | null {
  if (context.editableTarget || context.dialogOpen || event.altKey) return null;
  const letter = event.key.toLowerCase();
  if (letter === "z" && (event.ctrlKey || event.metaKey)) return event.shiftKey ? "redo" : "undo";
  if (letter === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) return "redo";
  return null;
}
