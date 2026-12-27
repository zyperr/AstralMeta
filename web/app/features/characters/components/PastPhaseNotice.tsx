"use client";

import { useSyncExternalStore } from "react";
import { isPastPhase, isoDateLocal } from "../utils/character.teams";

interface PastPhaseNoticeProps {
  /** Último día de la fase (AAAA-MM-DD). */
  phaseEnd: string;
  /** "Hoy" según el servidor (UTC): vale para el HTML inicial. */
  serverToday: string;
}

const subscribe = () => () => {};

/**
 * "Datos de una fase anterior." La página puede venir de la caché, así que el servidor solo
 * fija el primer pintado y el navegador lo recalcula con su fecha (sin desajuste de hidratación).
 */
export function PastPhaseNotice({ phaseEnd, serverToday }: PastPhaseNoticeProps) {
  const today = useSyncExternalStore(subscribe, () => isoDateLocal(new Date()), () => serverToday);
  if (!isPastPhase(phaseEnd, today)) return null;
  return <p className="mt-1 text-sm font-semibold text-brass">Datos de una fase anterior.</p>;
}
