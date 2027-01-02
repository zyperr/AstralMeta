import { describe, expect, it } from "vitest";
import type { BuildItem } from "../interfaces/build-draft.interface";
import {
  autoScrollStep,
  composeDrop,
  dragOffset,
  dropTarget,
  stepPlacement,
  type DragBox,
} from "./build-drag";

const item = (id: number, priority: BuildItem["priority"]): BuildItem => ({ id, name: `I${id}`, icon: "", priority, note: "" });

/**
 * Lista: zona S (20), filas 1 y 2 de S (100 c/u), zona A (20) con su hueco vacío (60), zona B (20), fila 3 de B.
 * Las cajas salen en el orden del documento.
 */
function boxes(): DragBox[] {
  const box = (key: string, type: DragBox["type"], priority: DragBox["priority"], id: number, top: number, height: number) => ({
    key,
    type,
    priority,
    id,
    top,
    height,
  });
  return [
    box("zone-S", "zone", "S", 0, 1000, 20),
    box("row-1", "row", "S", 1, 1020, 100),
    box("row-2", "row", "S", 2, 1120, 100),
    box("zone-A", "zone", "A", 0, 1220, 20),
    box("empty-A", "empty", "A", 0, 1240, 60),
    box("zone-B", "zone", "B", 0, 1300, 20),
    box("row-3", "row", "B", 3, 1320, 100),
  ];
}

describe("dropTarget", () => {
  it("dentro de una prioridad, el puesto sale de cuántas filas quedan por encima del puntero", () => {
    expect(dropTarget(boxes(), 2, 1050)).toEqual({ priority: "S", index: 0 });
    expect(dropTarget(boxes(), 2, 1100)).toEqual({ priority: "S", index: 1 });
  });

  it("la fila arrastrada no cuenta como vecina", () => {
    expect(dropTarget(boxes(), 1, 1200)).toEqual({ priority: "S", index: 1 });
  });

  it("sobre la zona de una prioridad vacía cae en su puesto 0", () => {
    expect(dropTarget(boxes(), 1, 1260)).toEqual({ priority: "A", index: 0 });
  });

  it("pasa a la prioridad siguiente al cruzar su separador", () => {
    expect(dropTarget(boxes(), 1, 1290)).toEqual({ priority: "A", index: 0 });
    expect(dropTarget(boxes(), 1, 1400)).toEqual({ priority: "B", index: 1 });
  });

  it("fuera de la lista llega al primer y al último puesto", () => {
    expect(dropTarget(boxes(), 3, 0)).toEqual({ priority: "S", index: 0 });
    expect(dropTarget(boxes(), 1, 5000)).toEqual({ priority: "B", index: 1 });
    expect(dropTarget(boxes(), 3, 5000)).toEqual({ priority: "B", index: 0 });
  });
});

describe("composeDrop", () => {
  it("abre el hueco donde caerá la fila y acomoda el resto debajo", () => {
    const layout = composeDrop(boxes(), 1, { priority: "S", index: 1 }, 1000);
    expect(layout.tops.get("zone-S")).toBe(1000);
    expect(layout.tops.get("row-2")).toBe(1020);
    expect(layout.gapTop).toBe(1120);
    expect(layout.tops.get("zone-A")).toBe(1220);
    expect(layout.tops.get("zone-B")).toBe(1300);
    expect(layout.tops.get("row-3")).toBe(1320);
    expect(layout.hidden.has("empty-A")).toBe(false);
  });

  it("al soltar en una prioridad vacía, el hueco reemplaza a su recuadro", () => {
    const layout = composeDrop(boxes(), 1, { priority: "A", index: 0 }, 1000);
    expect(layout.hidden.has("empty-A")).toBe(true);
    expect(layout.tops.get("row-2")).toBe(1020);
    expect(layout.tops.get("zone-A")).toBe(1120);
    expect(layout.gapTop).toBe(1140);
    expect(layout.tops.get("zone-B")).toBe(1240);
    expect(layout.tops.get("row-3")).toBe(1260);
  });

  it("al pasar al final de una prioridad con filas, el hueco queda después de la última", () => {
    const layout = composeDrop(boxes(), 1, { priority: "B", index: 1 }, 1000);
    expect(layout.tops.get("row-3")).toBe(layout.gapTop - 100);
    expect(layout.hidden.has("empty-A")).toBe(false);
  });
});

describe("dragOffset", () => {
  it("sigue al puntero y al scroll, acotado a la lista", () => {
    expect(dragOffset({ pointerY: 300, scrollY: 0, startPageY: 250, min: -100, max: 400 })).toBe(50);
    expect(dragOffset({ pointerY: 300, scrollY: 200, startPageY: 250, min: -100, max: 400 })).toBe(250);
    expect(dragOffset({ pointerY: 0, scrollY: 0, startPageY: 900, min: -100, max: 400 })).toBe(-100);
    expect(dragOffset({ pointerY: 900, scrollY: 0, startPageY: 0, min: -100, max: 400 })).toBe(400);
  });
});

describe("autoScrollStep", () => {
  const base = { barTop: 700, listTop: 0, listBottom: 5000, scrollY: 1000 };

  it("no se mueve lejos de los bordes", () => {
    expect(autoScrollStep({ ...base, pointerY: 300 })).toBe(0);
  });

  it("baja cerca del borde inferior, más rápido cuanto más cerca, con tope", () => {
    const slow = autoScrollStep({ ...base, pointerY: 640 });
    const fast = autoScrollStep({ ...base, pointerY: 690 });
    expect(slow).toBeGreaterThan(0);
    expect(fast).toBeGreaterThan(slow);
    expect(autoScrollStep({ ...base, pointerY: 5000 })).toBe(24);
  });

  it("sube cerca del borde superior, con tope", () => {
    expect(autoScrollStep({ ...base, pointerY: 60 })).toBeLessThan(0);
    expect(autoScrollStep({ ...base, pointerY: -500 })).toBe(-24);
  });

  it("no baja si el final de la lista ya se ve sobre la barra, ni sube si el inicio ya se ve", () => {
    expect(autoScrollStep({ ...base, listBottom: 1500, pointerY: 690 })).toBe(0);
    expect(autoScrollStep({ ...base, listTop: 1200, pointerY: 20 })).toBe(0);
  });
});

describe("stepPlacement (teclado)", () => {
  const list = [item(1, "S"), item(2, "S"), item(3, "B")];

  it("sube y baja dentro de su prioridad", () => {
    expect(stepPlacement(list, 2, -1)).toEqual({ priority: "S", index: 0 });
    expect(stepPlacement(list, 1, 1)).toEqual({ priority: "S", index: 1 });
  });

  it("al pasar el borde entra a la prioridad vecina: al final de la de arriba o al inicio de la de abajo", () => {
    expect(stepPlacement(list, 2, 1)).toEqual({ priority: "A", index: 0 });
    expect(stepPlacement(list, 3, -1)).toEqual({ priority: "A", index: 0 });
  });

  it("recorre una prioridad vacía en un paso", () => {
    const moved = [item(1, "S"), item(2, "A"), item(3, "A")];
    expect(stepPlacement(moved, 1, 1)).toEqual({ priority: "A", index: 0 });
    expect(stepPlacement(moved, 2, -1)).toEqual({ priority: "S", index: 1 });
    expect(stepPlacement(moved, 3, 1)).toEqual({ priority: "B", index: 0 });
  });

  it("es null en los extremos de la lista o si el ítem no existe", () => {
    expect(stepPlacement(list, 1, -1)).toBeNull();
    expect(stepPlacement(list, 3, 1)).toBeNull();
    expect(stepPlacement(list, 99, 1)).toBeNull();
  });
});
