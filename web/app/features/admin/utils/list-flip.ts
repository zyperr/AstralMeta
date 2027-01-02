/**
 * Animación FLIP de una lista: antes de cambiar el orden se anota dónde está cada elemento
 * (`data-flip="clave"`) y, después de redibujar, cada uno parte desde su lugar anterior hasta el nuevo.
 * Solo usa `transform` y dura 200 ms. Con movimiento reducido no anima.
 */
const DURATION_MS = 200;
const EASE = `transform ${DURATION_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;

export const FLIP_EASE = EASE;

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Posición en la página (no en la ventana) de cada elemento animable, con las transformaciones que tenga ahora. */
export function snapshotFlip(root: HTMLElement): Map<string, number> {
  const top = new Map<string, number>();
  const scrollY = window.scrollY;
  for (const element of root.querySelectorAll<HTMLElement>("[data-flip]")) {
    top.set(element.dataset.flip ?? "", element.getBoundingClientRect().top + scrollY);
  }
  return top;
}

/** Anima desde `first` hasta donde quedó cada elemento. Los que no existían entran desde un poco arriba. */
export function playFlip(root: HTMLElement, first: ReadonlyMap<string, number>): void {
  if (prefersReducedMotion()) return;
  const scrollY = window.scrollY;
  const moved: HTMLElement[] = [];
  for (const element of root.querySelectorAll<HTMLElement>("[data-flip]")) {
    const before = first.get(element.dataset.flip ?? "");
    if (before === undefined) {
      if (element.dataset.box === "row") {
        element.style.transition = "none";
        element.style.transform = "translateY(-10px) scale(0.985)";
        moved.push(element);
      }
      continue;
    }
    const delta = before - (element.getBoundingClientRect().top + scrollY);
    if (Math.abs(delta) > 1) {
      // Sin transición: si quedó una de una animación anterior, el salto de partida se vería como otra animación.
      element.style.transition = "none";
      element.style.transform = `translateY(${delta}px)`;
      moved.push(element);
    }
  }
  if (moved.length === 0) return;
  // Se fuerza el cálculo de estilos para que el navegador tome la posición de partida.
  void root.offsetHeight;
  for (const element of moved) {
    element.style.transition = EASE;
    element.style.transform = "";
  }
  window.setTimeout(() => {
    for (const element of moved) if (element.isConnected) element.style.transition = "";
  }, DURATION_MS + 60);
}
