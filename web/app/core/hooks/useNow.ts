"use client";

import { useSyncExternalStore } from "react";

/** Reloj compartido: una sola cuenta por segundo para todos los contadores de la página. */
let current = Date.now();
const listeners = new Set<() => void>();
let timer: number | undefined;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (listeners.size === 1) {
    current = Date.now();
    timer = window.setInterval(() => {
      current = Date.now();
      for (const notify of listeners) notify();
    }, 1000);
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) window.clearInterval(timer);
  };
}

const clientSnapshot = () => current;

/** En el servidor y durante la hidratación, la hora cortada al segundo: dos lecturas seguidas dan lo mismo. */
const serverSnapshot = () => Math.floor(Date.now() / 1000) * 1000;

/**
 * Milisegundos de "ahora", actualizados cada segundo (solo en el navegador). El texto de una cuenta
 * regresiva puede diferir en un segundo entre el HTML del servidor y la hidratación: va con
 * `suppressHydrationWarning`.
 */
export function useNow(): number {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
