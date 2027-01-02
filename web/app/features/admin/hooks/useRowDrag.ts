"use client";

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { BuildPriority } from "../interfaces/publish.interface";
import type { Placement } from "../utils/build-draft";
import {
  autoScrollStep,
  composeDrop,
  dragOffset,
  dropTarget,
  type DragBox,
} from "../utils/build-drag";
import { FLIP_EASE, playFlip, prefersReducedMotion, snapshotFlip } from "../utils/list-flip";
import { BUILD_PRIORITIES } from "../utils/publish-request";

/** Lo que el arrastre necesita saber del editor; se relee en cada arrastre, no al montar. */
export interface RowDragContext {
  /** Falso mientras no se puede arrastrar (p. ej. al elegir varios a la vez). */
  enabled: boolean;
  /** Cuántos ítems tiene la lista. */
  total: number;
  placementOf: (id: number) => Placement | null;
  nameOf: (id: number) => string;
  /** Se llama dentro de `flushSync`: debe aplicar el cambio al borrador. */
  onDrop: (id: number, from: Placement, to: Placement) => void;
  announce: (text: string) => void;
}

export interface RowDragTargets {
  list: RefObject<HTMLUListElement | null>;
  /** Marca del lugar donde caerá la fila; vive junto a la lista, en el mismo contenedor. */
  slot: RefObject<HTMLDivElement | null>;
  /** Etiqueta "Pasa a A · puesto 3 de 9" que sigue a la fila. */
  tip: RefObject<HTMLSpanElement | null>;
}

interface Measured {
  el: HTMLElement;
  box: DragBox;
}

const MOVE_THRESHOLD = 4;
const rank = (priority: BuildPriority) => BUILD_PRIORITIES.indexOf(priority);

function measure(list: HTMLElement): Measured[] {
  const scrollY = window.scrollY;
  const measured: Measured[] = [];
  for (const el of list.children) {
    if (!(el instanceof HTMLElement) || !el.dataset.box) continue;
    const rect = el.getBoundingClientRect();
    measured.push({
      el,
      box: {
        key: el.dataset.flip ?? "",
        type: el.dataset.box as DragBox["type"],
        priority: el.dataset.priority as BuildPriority,
        id: Number(el.dataset.id ?? 0),
        top: rect.top + scrollY,
        height: rect.height,
      },
    });
  }
  return measured;
}

function barTop(): number {
  return document.querySelector("[data-publish-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
}

/** Un arrastre de principio a fin. Devuelve cómo abortarlo (al desmontar). */
function runDrag(
  targets: RowDragTargets,
  getContext: () => RowDragContext,
  id: number,
  start: { pointerId: number; y: number },
): (() => void) | null {
  const list = targets.list.current;
  const from = getContext().placementOf(id);
  if (!list || !from) return null;

  let active = false;
  let pointerY = start.y;
  const startPageY = start.y + window.scrollY;
  let raf = 0;
  let to: Placement = from;
  let signature = "";
  let announced = false;
  let rows: Measured[] = [];
  let mine: Measured | undefined;
  let listTop = 0;
  let listBottom = 0;
  let min = 0;
  let max = 0;
  const reduced = prefersReducedMotion();
  const previousBody = { cursor: document.body.style.cursor, userSelect: document.body.style.userSelect };

  const hideMarks = () => {
    if (targets.slot.current) targets.slot.current.style.display = "none";
    if (targets.tip.current) targets.tip.current.style.display = "none";
  };

  const activate = () => {
    rows = measure(list);
    mine = rows.find(({ box }) => box.type === "row" && box.id === id);
    if (!mine || rows.length === 0) return false;
    listTop = rows[0].box.top;
    const last = rows[rows.length - 1].box;
    listBottom = last.top + last.height;
    min = listTop - mine.box.top;
    max = listBottom - mine.box.top - mine.box.height;
    for (const { el } of rows) {
      el.style.transition = el === mine.el || reduced ? "none" : FLIP_EASE;
    }
    mine.el.dataset.dragging = "true";
    if (targets.slot.current) {
      targets.slot.current.style.display = "block";
      targets.slot.current.style.height = `${mine.box.height}px`;
    }
    if (targets.tip.current) targets.tip.current.style.display = "block";
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
    const context = getContext();
    context.announce(`Levantaste ${context.nameOf(id)}. Soltala en otra posición o prioridad.`);
    active = true;
    return true;
  };

  const update = () => {
    if (!active || !mine) return;
    const context = getContext();
    const pointer = Math.max(0, Math.min(pointerY, barTop() - 8));
    const offset = dragOffset({ pointerY: pointer, scrollY: window.scrollY, startPageY, min, max });
    // La fila cae donde está el puntero, no donde queda su centro: las filas con nota son altas y el
    // recuadro de una prioridad vacía, bajo, así que el centro de la fila caería siempre más abajo de lo que se apunta.
    to = dropTarget(
      rows.map(({ box }) => box),
      id,
      pointer + window.scrollY,
    );
    const layout = composeDrop(
      rows.map(({ box }) => box),
      id,
      to,
      listTop,
    );
    for (const { el, box } of rows) {
      if (el === mine.el) continue;
      const top = layout.tops.get(box.key);
      el.style.transform = top === undefined ? "" : `translateY(${top - box.top}px)`;
      el.style.opacity = layout.hidden.has(box.key) ? "0" : "";
      if (box.type === "zone") el.toggleAttribute("data-over", box.priority === to.priority);
    }
    mine.el.style.transform = `translateY(${offset}px) scale(1.01)`;
    if (targets.slot.current) {
      targets.slot.current.style.transform = `translateY(${layout.gapTop - listTop}px)`;
    }
    const place =
      rows.filter(({ box }) => box.type === "row" && box.id !== id && rank(box.priority) < rank(to.priority))
        .length +
      to.index +
      1;
    const changed = to.priority !== from.priority;
    if (targets.tip.current) {
      targets.tip.current.style.transform = `translateY(${mine.box.top - listTop + offset - 13}px)`;
      targets.tip.current.textContent = `${changed ? `Pasa a ${to.priority}` : `Queda en ${to.priority}`} · puesto ${place} de ${context.total}`;
    }
    const next = `${to.priority}:${to.index}`;
    if (next !== signature) {
      signature = next;
      // El primer cálculo es el lugar de origen: no se anuncia.
      if (announced) {
        context.announce(
          `${changed ? `Pasa a prioridad ${to.priority}, ` : ""}puesto ${place} de ${context.total}, prioridad ${to.priority}.`,
        );
      }
      announced = true;
    }
  };

  const tick = () => {
    const step = autoScrollStep({ pointerY, barTop: barTop(), listTop, listBottom, scrollY: window.scrollY });
    if (step !== 0) window.scrollBy(0, step);
    update();
    raf = requestAnimationFrame(tick);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== start.pointerId) return;
    pointerY = event.clientY;
    if (!active && Math.abs(event.clientY - start.y) > MOVE_THRESHOLD && activate()) {
      raf = requestAnimationFrame(tick);
    }
    if (active) {
      event.preventDefault();
      update();
    }
  };

  const detach = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("keydown", onKey, true);
    cancelAnimationFrame(raf);
    document.body.style.cursor = previousBody.cursor;
    document.body.style.userSelect = previousBody.userSelect;
  };

  const clearStyles = () => {
    for (const { el } of rows) {
      el.style.transition = "";
      el.style.transform = "";
      el.style.opacity = "";
      el.removeAttribute("data-over");
      delete el.dataset.dragging;
    }
    hideMarks();
  };

  const finish = (commit: boolean) => {
    detach();
    if (!active || !mine) return;
    const context = getContext();
    if (commit && (to.priority !== from.priority || to.index !== from.index)) {
      // Se anota dónde está todo ahora (con la fila en el aire) y la lista se anima desde ahí.
      const first = snapshotFlip(list);
      clearStyles();
      flushSync(() => context.onDrop(id, from, to));
      playFlip(list, first);
    } else {
      // Cancelar, o soltar donde estaba: todo vuelve a su lugar.
      for (const { el } of rows) {
        el.style.transition = reduced ? "none" : FLIP_EASE;
        el.style.transform = "";
        el.style.opacity = "";
        el.removeAttribute("data-over");
      }
      hideMarks();
      const settled = rows;
      window.setTimeout(() => {
        for (const { el } of settled) {
          el.style.transition = "";
          delete el.dataset.dragging;
        }
      }, reduced ? 0 : 220);
      if (!commit) context.announce(`Cancelaste. ${context.nameOf(id)} sigue en su lugar.`);
    }
    list.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus({ preventScroll: true });
  };

  function onUp(event: PointerEvent) {
    if (event.pointerId === start.pointerId) finish(true);
  }
  function onCancel(event: PointerEvent) {
    if (event.pointerId === start.pointerId) finish(false);
  }
  function onKey(event: KeyboardEvent) {
    if (!active || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    finish(false);
  }

  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKey, true);
  return () => {
    if (active) {
      clearStyles();
      active = false;
    }
    detach();
  };
}

/**
 * Arrastre de filas con eventos de puntero (mouse, táctil y lápiz). `begin` va en el `onPointerDown` de la
 * manija: el arrastre arranca al moverse unos píxeles y el resto es geometría pura (`utils/build-drag`).
 * Mientras dura no se vuelve a dibujar nada: las filas se mueven con `transform` directo.
 */
export function useRowDrag(targets: RowDragTargets, context: RowDragContext) {
  const latest = useRef(context);
  const abort = useRef<(() => void) | null>(null);

  useEffect(() => {
    latest.current = context;
  });

  useEffect(() => {
    return () => {
      abort.current?.();
    };
  }, []);

  const { list, slot, tip } = targets;
  const begin = useCallback(
    (event: ReactPointerEvent<HTMLElement>, id: number) => {
      if (!latest.current.enabled || abort.current) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const handle = event.currentTarget;
      // Sin esto el navegador selecciona texto o arranca su propio arrastre.
      event.preventDefault();
      handle.focus({ preventScroll: true });
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        // Un puntero que ya terminó: el arrastre simplemente no empieza.
      }
      const stop = runDrag(
        { list, slot, tip },
        () => latest.current,
        id,
        { pointerId: event.pointerId, y: event.clientY },
      );
      if (!stop) return;
      const { pointerId } = event;
      const release = () => {
        abort.current = null;
        window.removeEventListener("pointerup", onEnd, true);
        window.removeEventListener("pointercancel", onEnd, true);
      };
      // Otro dedo que se levanta no libera el arrastre en curso.
      const onEnd = (end: PointerEvent) => {
        if (end.pointerId === pointerId) release();
      };
      // El cierre real lo hace el propio arrastre; esto solo libera el candado para el siguiente.
      window.addEventListener("pointerup", onEnd, true);
      window.addEventListener("pointercancel", onEnd, true);
      abort.current = () => {
        release();
        stop();
      };
    },
    [list, slot, tip],
  );

  return { begin };
}
