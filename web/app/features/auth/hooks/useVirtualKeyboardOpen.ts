"use client";

import { useSyncExternalStore } from "react";
import { isKeyboardOpen } from "../utils/registro.flow";

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  viewport.addEventListener("resize", onChange);
  return () => viewport.removeEventListener("resize", onChange);
}

function snapshot(): boolean {
  const viewport = window.visualViewport;
  return viewport ? isKeyboardOpen(window.innerHeight, viewport.height) : false;
}

/** True con el teclado virtual abierto (el alto visible se achica). En el servidor, false. */
export function useVirtualKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
