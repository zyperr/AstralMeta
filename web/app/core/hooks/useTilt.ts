import { useRef, useState } from "react";
import type { PointerEvent } from "react";

/** Inclinación máxima de la carta, en grados, cuando el cursor llega a un borde. */
const MAX_TILT = 12;

/** Brillo que sigue al cursor. Sus coordenadas (--mx / --my) las escribe el hook useTilt. */
export const TILT_GLARE =
  "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(circle_at_var(--mx,50%)_var(--my,50%),rgba(255,255,255,0.22),transparent_55%)]";

/** Contenedor que da profundidad a la inclinación (no gira). */
export const TILT_PERSPECTIVE = "block [perspective:900px]";

/** Elemento que gira: lleva `tiltRef` y lee las variables --rx / --ry que escribe el hook. */
export const TILT_SURFACE =
  "relative block transform-3d transition-transform duration-500 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] group-hover:duration-100 motion-reduce:transition-none";

/**
 * Inclinación 3D de una carta que sigue al cursor.
 * Uso: `const { tiltRef, hovered, tiltHandlers } = useTilt()`; `tiltRef` va en el elemento que
 * gira y `{...tiltHandlers}` en el enlace o botón contenedor (que no gira).
 *
 * La inclinación NO usa estado de React: se escribe directo en variables CSS
 * (--rx, --ry, --mx, --my) para no volver a renderizar la carta en cada
 * movimiento del mouse. El estado solo guarda si hay hover (para la figura que sale del marco).
 */
export function useTilt() {
  const tiltRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);

  // Solo reacciona a un mouse real, y respeta "reducir movimiento" del sistema.
  const canAnimate = (e: PointerEvent) =>
    e.pointerType === "mouse" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onPointerEnter = (e: PointerEvent<HTMLElement>) => {
    if (canAnimate(e)) setHovered(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const tilt = tiltRef.current;
    if (!tilt || !canAnimate(e)) return;
    // Se mide el contenedor (que no gira) y no la carta inclinada, para evitar saltos.
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width; // 0 a 1
    const y = (e.clientY - box.top) / box.height; // 0 a 1
    tilt.style.setProperty("--ry", `${(x - 0.5) * 2 * MAX_TILT}deg`);
    tilt.style.setProperty("--rx", `${-(y - 0.5) * 2 * MAX_TILT}deg`);
    tilt.style.setProperty("--mx", `${x * 100}%`);
    tilt.style.setProperty("--my", `${y * 100}%`);
  };

  const onPointerLeave = () => {
    setHovered(false);
    const tilt = tiltRef.current;
    if (!tilt) return;
    for (const name of ["--rx", "--ry", "--mx", "--my"]) tilt.style.removeProperty(name);
  };

  return { tiltRef, hovered, tiltHandlers: { onPointerEnter, onPointerMove, onPointerLeave } };
}
