"use client";

import { useState } from "react";
import { useIsClient } from "../../../core/hooks/useIsClient";
import { formatInstant } from "../utils/player-character.utils";

interface LocalTimeProps {
  iso: string;
  withTime?: boolean;
}

/**
 * Una fecha en la zona del navegador. El servidor no la conoce: el HTML sale en UTC y, ya hidratada la
 * página, se muestra en la hora local (si no, el texto diferiría entre servidor y cliente).
 */
export function LocalTime({ iso, withTime = false }: LocalTimeProps) {
  const client = useIsClient();
  // "Hoy" se decide con la hora en que se montó: no hace falta que cambie a medianoche.
  const [now] = useState(() => Date.now());
  const text = formatInstant(iso, { now, timeZone: client ? undefined : "UTC", withTime });
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text ?? "fecha desconocida"}
    </time>
  );
}
