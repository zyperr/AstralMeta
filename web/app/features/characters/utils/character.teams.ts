import type { TeamGroup, TeamGroupId } from "../interfaces/character-teams.interface";
import { formatNumber } from "./character.builds";

/** Orden fijo de los grupos (el mismo que publica la API). */
export const GROUP_ORDER: readonly TeamGroupId[] = ["E0", "E1_E2", "E3_E6"];

/** Nombre del grupo en la web. Describen al equipo completo, no al personaje. */
export const GROUP_LABEL: Record<TeamGroupId, string> = {
  E0: "Sin eidolones",
  E1_E2: "E1–E2",
  E3_E6: "E3–E6",
};

/** Qué significa cada grupo (según el código de la fuente, `check_whale` con CONS_LIMIT = 2). */
export const GROUP_DESCRIPTION: Record<TeamGroupId, string> = {
  E0: "Ningún personaje 5★ de edición limitada del equipo tiene eidolones.",
  E1_E2: "Algún 5★ de edición limitada del equipo tiene E1 o E2, y ninguno tiene más.",
  E3_E6: "Algún 5★ de edición limitada del equipo tiene E3 o más.",
};

export const NO_ROUNDS_TEXT = "sin dato";

const COUNT_FORMAT = new Intl.NumberFormat("es-ES", { useGrouping: "always", maximumFractionDigits: 0 });

/** 1.91 → "1,91%"; 100 → "100%". */
export function formatPercent(n: number): string {
  return `${formatNumber(n)}%`;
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
