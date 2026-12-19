import type { ReactNode } from "react";

/**
 * Tarjeta con esquinas cortadas y borde de 1 px (el borde real se recortaría en las esquinas).
 * Llena el alto de su celda para que las tarjetas de una misma fila queden iguales.
 */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative h-full p-px ${className}`}>
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative flex h-full min-w-0 flex-col bg-hull p-4">{children}</div>
    </div>
  );
}
