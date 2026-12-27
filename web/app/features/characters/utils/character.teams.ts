import type { TeamGroup, TeamGroupId } from "../interfaces/character-teams.interface";
import { formatNumber } from "./character.builds";

/** Orden fijo de los grupos (el mismo que publica la API). */
export const GROUP_ORDER: readonly TeamGroupId[] = ["E0", "E1_E2", "E3_E6"];

/** Nombre del grupo en la web. Describen los eidolones del jugador en el piso, no los del personaje. */
export const GROUP_LABEL: Record<TeamGroupId, string> = {
  E0: "Sin eidolones",
  E1_E2: "E1–E2",
  E3_E6: "E3–E6",
};

/**
 * Qué significa cada grupo. MocStats clasifica cada equipo con sus eidolones y los de otro equipo que
 * el jugador usó en el mismo piso (`check_whale` con CONS_LIMIT = 2, más `get_side_comp`).
 */
export const GROUP_DESCRIPTION: Record<TeamGroupId, string> = {
  E0: "Ningún 5★ de edición limitada de este equipo ni del otro tiene eidolones.",
  E1_E2:
    "Algún 5★ de edición limitada de este equipo o del otro tiene E1 o E2, y ninguno tiene más.",
  E3_E6: "Algún 5★ de edición limitada de este equipo o del otro tiene E3 o más.",
};

export const NO_ROUNDS_TEXT = "sin dato";

const COUNT_FORMAT = new Intl.NumberFormat("es-ES", { useGrouping: "always", maximumFractionDigits: 0 });

/** 1.91 → "1,91%"; 100 → "100%". */
export function formatPercent(n: number): string {
  return `${formatNumber(n)}%`;
}

/** 24.4 → "+24,4%": lo que se suma a una base. */
export function formatBonus(n: number): string {
  return `+${formatPercent(n)}`;
}

/** 14242 → "14.242"; 1234 → "1.234" (es-ES no agrupa las cuatro cifras por defecto). */
export function formatCount(n: number): string {
  return COUNT_FORMAT.format(n);
}

/** Rondas promedio; null es "sin dato" (nunca 0 ni 99,99). */
export function formatRounds(n: number | null): string {
  return n === null ? NO_ROUNDS_TEXT : formatNumber(n);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Indica si el texto es una fecha AAAA-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && ISO_DATE.test(value);
}

/** "2026-11-18" → "18/11/2026", sin pasar por Date (no hay desfase de zona horaria). */
export function formatDate(iso: string): string {
  const match = ISO_DATE.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

/** La fase ya terminó si su último día es anterior a hoy. Ambas fechas, AAAA-MM-DD. */
export function isPastPhase(phaseEnd: string, today: string): boolean {
  return phaseEnd < today;
}

const two = (n: number) => String(n).padStart(2, "0");

/** Fecha del reloj local como AAAA-MM-DD. */
export function isoDateLocal(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Fecha en UTC como AAAA-MM-DD (para el servidor). */
export function isoDateUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
}

/** Grupo inicial: Sin eidolones; si no tiene datos, el primero que los tenga. */
export function defaultGroupId(groups: readonly TeamGroup[]): TeamGroupId {
  return groups.find((group) => group.hasData)?.id ?? "E0";
}
