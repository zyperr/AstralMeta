"use client";

import { useEffect, useState } from "react";
import {
  type Availability,
  availabilityFromResponse,
  initialAvailability,
  normalizeUsername,
} from "../utils/registro.flow";

const DEBOUNCE_MS = 400;

/**
 * Consulta si el nombre está libre mientras se escribe (R11), con espera entre teclas y cancelando
 * la consulta anterior. Lo que se decide sin la API (vacío, formato) no hace pedidos.
 */
export function useUsernameAvailability(raw: string, current?: string | null): Availability {
  const name = normalizeUsername(raw);
  const local = initialAvailability(raw, current);
  const needsCheck = local.estado === "comprobando";
  const [checked, setChecked] = useState<{ name: string; result: Availability } | null>(null);

  useEffect(() => {
    if (!needsCheck) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/username-available?${new URLSearchParams({ u: name })}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const body: unknown = await res.json().catch(() => undefined);
        setChecked({ name, result: availabilityFromResponse(res.status, body) });
      } catch {
        if (controller.signal.aborted) return;
        setChecked({ name, result: availabilityFromResponse(null, undefined) });
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [name, needsCheck]);

  if (!needsCheck) return local;
  return checked?.name === name ? checked.result : local;
}
