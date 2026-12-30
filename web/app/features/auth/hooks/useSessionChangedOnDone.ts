"use client";

import { useEffect, useRef } from "react";
import { finishedPending, notifySessionChanged } from "../utils/session-events";

/**
 * Avisa al encabezado cuando termina una acción que cambia la sesión (cerrar sesión, cancelar el
 * borrado). El cierre de sesión que redirige a la misma página no cambia la ruta, así que sin este
 * aviso el encabezado seguiría mostrando la cuenta (B-007).
 */
export function useSessionChangedOnDone(pending: boolean) {
  const before = useRef(false);

  useEffect(() => {
    if (finishedPending(before.current, pending)) notifySessionChanged();
    before.current = pending;
  }, [pending]);
}
