"use client";

import { useSyncExternalStore } from "react";

/** True si la consulta de medios se cumple. En el servidor y al hidratar es false (diseño móvil). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
