"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  beginEra,
  clearHistory,
  createHistory,
  dropBeforeEra,
  historySize,
  peekHistory,
  peekRedo,
  pushHistory,
  redoHistory,
  undoHistory,
  type History,
} from "../utils/history";
import { historyShortcut } from "../utils/undo-shortcut";

/**
 * Historial de deshacer y rehacer para una pantalla (ver `utils/history.ts` para el uso). Las operaciones se
 * llaman desde manejadores de eventos, no al renderizar: leen y escriben un ref para que dos llamadas
 * seguidas (p. ej. dos flechas apretadas rápido) vean siempre las pilas al día. `nextLabel`, `redoLabel`
 * y `size` sirven para dibujar.
 */
export function useHistory<S>() {
  const [snapshot, setSnapshot] = useState<History<S>>(createHistory<S>);
  const ref = useRef<History<S>>(snapshot);

  const commit = useCallback((next: History<S>) => {
    ref.current = next;
    setSnapshot(next);
  }, []);

  const push = useCallback(
    (state: S, label: string, options?: { key?: string }) => commit(pushHistory(ref.current, state, label, options)),
    [commit],
  );

  /** Deshace lo último. Recibe el estado de ahora (para poder rehacer) y devuelve el que hay que aplicar, o null. */
  const undo = useCallback(
    (current: S): { state: S; label: string } | null => {
      const result = undoHistory(ref.current, current);
      if (!result) return null;
      commit(result.history);
      return { state: result.state, label: result.label };
    },
    [commit],
  );

  /** Vuelve a aplicar lo último que se deshizo. Recibe el estado de ahora y devuelve el que hay que aplicar, o null. */
  const redo = useCallback(
    (current: S): { state: S; label: string } | null => {
      const result = redoHistory(ref.current, current);
      if (!result) return null;
      commit(result.history);
      return { state: result.state, label: result.label };
    },
    [commit],
  );

  const clear = useCallback(() => commit(clearHistory(ref.current)), [commit]);

  /** Abre una era nueva (p. ej. al empezar a publicar) y devuelve su número. */
  const startEra = useCallback((): number => {
    const next = beginEra(ref.current);
    commit(next);
    return next.era;
  }, [commit]);

  const dropBefore = useCallback((era: number) => commit(dropBeforeEra(ref.current, era)), [commit]);

  // Al salir de la pantalla se sueltan las referencias a los estados guardados.
  useEffect(
    () => () => {
      ref.current = createHistory<S>();
    },
    [],
  );

  return useMemo(
    () => ({
      push,
      undo,
      redo,
      clear,
      startEra,
      dropBefore,
      nextLabel: peekHistory(snapshot)?.label ?? null,
      redoLabel: peekRedo(snapshot)?.label ?? null,
      size: historySize(snapshot),
    }),
    [push, undo, redo, clear, startEra, dropBefore, snapshot],
  );
}

/** ¿El foco está en algo donde Ctrl+Z ya significa otra cosa? */
function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select, [contenteditable='true']") !== null)
  );
}

/**
 * Llama a `onUndo` con Ctrl+Z o Cmd+Z y a `onRedo` con Ctrl+Shift+Z, Cmd+Shift+Z o Ctrl+Y, salvo en campos
 * de texto y con un diálogo modal abierto. `enabled` en falso lo apaga.
 */
export function useHistoryShortcuts(handlers: { onUndo: () => void; onRedo: () => void }, enabled = true) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyShortcut(event, {
        editableTarget: isEditable(event.target),
        dialogOpen: document.querySelector("dialog[open]") !== null,
      });
      if (!action) return;
      event.preventDefault();
      if (action === "undo") latest.current.onUndo();
      else latest.current.onRedo();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
