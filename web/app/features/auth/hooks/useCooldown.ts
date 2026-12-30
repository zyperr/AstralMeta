"use client";

import { useEffect, useState } from "react";
import { RESEND_COOLDOWN_SECONDS, cooldownLeft } from "../utils/registro.flow";

export interface Cooldown {
  /** Momento (ms) desde el que se cuenta la espera. */
  startedAt: number;
  seconds: number;
}

export const startCooldown = (seconds: number = RESEND_COOLDOWN_SECONDS): Cooldown => ({
  startedAt: Date.now(),
  seconds,
});

/** Segundos que faltan para poder reenviar el código; se actualiza una vez por segundo. */
export function useCooldown(cooldown: Cooldown | null): number {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!cooldown) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [cooldown]);

  if (!cooldown) return 0;
  // Hasta el primer tic se muestra la espera completa.
  const reference = now === null || now < cooldown.startedAt ? cooldown.startedAt : now;
  return Math.min(cooldown.seconds, cooldownLeft(cooldown.startedAt, reference, cooldown.seconds));
}
