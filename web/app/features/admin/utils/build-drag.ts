import type { BuildItem } from "../interfaces/build-draft.interface";
import type { BuildPriority } from "../interfaces/publish.interface";
import type { Placement } from "./build-draft";
import { BUILD_PRIORITIES } from "./publish-request";

/**
 * Geometría del arrastre de filas, sin DOM: las cajas se miden al levantar la fila y todo lo demás son
 * cuentas. Las cajas van en el orden del documento: por prioridad, su separador, su recuadro vacío (si no
 * tiene filas) y sus filas.
 */
export interface DragBox {
  key: string;
  type: "row" | "zone" | "empty";
  priority: BuildPriority;
  /** Id del ítem; 0 en separadores y recuadros. */
  id: number;
  top: number;
  height: number;
}

const rank = (priority: BuildPriority) => BUILD_PRIORITIES.indexOf(priority);

/** Hasta dónde se mueve el scroll por cuadro. */
const MAX_SCROLL_STEP = 24;
/** Distancia al borde (o a la barra de publicar) a partir de la cual empieza el scroll automático. */
const EDGE = 80;

/**
 * Dónde caería la fila `dragId` si se suelta con el puntero en `pointerY` (página): la prioridad es la del
 * último separador que quedó arriba y el puesto, cuántas filas de esa prioridad (sin contar la propia)
 * tienen su mitad arriba del puntero. Fuera de la lista llega al primer o último puesto.
 */
export function dropTarget(boxes: readonly DragBox[], dragId: number, pointerY: number): Placement {
  let priority = BUILD_PRIORITIES[0];
  for (const box of boxes) if (box.type === "zone" && box.top <= pointerY) priority = box.priority;
  const index = boxes.filter(
    (box) => box.type === "row" && box.id !== dragId && box.priority === priority && box.top + box.height / 2 < pointerY,
  ).length;
  return { priority, index };
}

export interface DropLayout {
  /** Dónde queda cada caja (por `key`) con el hueco abierto; la fila arrastrada no está. */
  tops: Map<string, number>;
  /** Dónde queda el hueco de la fila arrastrada. */
  gapTop: number;
  /** Recuadros vacíos que dejan su lugar al hueco. */
  hidden: Set<string>;
}

/** Acomoda las cajas como quedarían si `dragId` se soltara en `target`, a partir de `base`. */
export function composeDrop(
  boxes: readonly DragBox[],
  dragId: number,
  target: Placement,
  base: number,
): DropLayout {
  const tops = new Map<string, number>();
  const hidden = new Set<string>();
  const mine = boxes.find((box) => box.type === "row" && box.id === dragId);
  const room = mine?.height ?? 0;
  let y = base;
  let gapTop = base;
  for (const priority of BUILD_PRIORITIES) {
    const zone = boxes.find((box) => box.type === "zone" && box.priority === priority);
    if (zone) {
      tops.set(zone.key, y);
      y += zone.height;
    }
    const rows = boxes.filter((box) => box.type === "row" && box.priority === priority && box.id !== dragId);
    const blank = boxes.find((box) => box.type === "empty" && box.priority === priority);
    rows.forEach((row, index) => {
      if (priority === target.priority && index === target.index) {
        gapTop = y;
        y += room;
      }
      tops.set(row.key, y);
      y += row.height;
    });
    if (priority === target.priority && target.index >= rows.length) {
      gapTop = y;
      y += room;
    }
    if (blank) {
      if (rows.length === 0 && priority !== target.priority) {
        tops.set(blank.key, y);
        y += blank.height;
      } else {
        hidden.add(blank.key);
      }
    }
  }
  return { tops, gapTop, hidden };
}

/** Cuánto se corrió la fila desde donde estaba: sigue al puntero y al scroll, sin salirse de la lista. */
export function dragOffset(input: {
  pointerY: number;
  scrollY: number;
  startPageY: number;
  min: number;
  max: number;
}): number {
  const raw = input.pointerY + input.scrollY - input.startPageY;
  return Math.max(input.min, Math.min(input.max, raw));
}

/**
 * Cuánto mover el scroll este cuadro mientras se arrastra: cerca del borde superior o de la barra de
 * publicar, más rápido cuanto más cerca, y nada si ya se ve el extremo de la lista en esa dirección.
 */
export function autoScrollStep(input: {
  pointerY: number;
  barTop: number;
  listTop: number;
  listBottom: number;
  scrollY: number;
}): number {
  const { pointerY, barTop, listTop, listBottom, scrollY } = input;
  const bottomEdge = barTop - EDGE;
  let step = 0;
  if (pointerY < EDGE) step = -Math.ceil((EDGE - pointerY) / 3);
  else if (pointerY > bottomEdge) step = Math.ceil((pointerY - bottomEdge) / 3);
  if (step > 0 && listBottom <= scrollY + barTop - 12) return 0;
  if (step < 0 && listTop >= scrollY + 72) return 0;
  return Math.max(-MAX_SCROLL_STEP, Math.min(MAX_SCROLL_STEP, step));
}

/**
 * Un paso del teclado (flecha arriba o abajo): un puesto dentro de su prioridad y, al llegar al borde,
 * a la prioridad vecina (al final de la de arriba, al inicio de la de abajo). Null en los extremos.
 */
export function stepPlacement(list: readonly BuildItem[], id: number, direction: -1 | 1): Placement | null {
  const item = list.find((current) => current.id === id);
  if (!item) return null;
  const others = (priority: BuildPriority) =>
    list.filter((current) => current.priority === priority && current.id !== id).length;
  const index = list.filter((current) => current.priority === item.priority).indexOf(item);
  const at = rank(item.priority);
  if (direction < 0) {
    if (index > 0) return { priority: item.priority, index: index - 1 };
    if (at === 0) return null;
    const priority = BUILD_PRIORITIES[at - 1];
    return { priority, index: others(priority) };
  }
  if (index < others(item.priority)) return { priority: item.priority, index: index + 1 };
  if (at === BUILD_PRIORITIES.length - 1) return null;
  return { priority: BUILD_PRIORITIES[at + 1], index: 0 };
}
