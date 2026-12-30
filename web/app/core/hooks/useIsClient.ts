"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False en el servidor y al hidratar; true después. Sirve para mostrar lo que depende del navegador sin descuadrar el HTML. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
