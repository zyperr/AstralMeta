import type { NoticeTone } from "../../../core/components/Notice";
import type { PlayerCharacter, ReplacedCharacter } from "../interfaces/player-character.interface";

const UID_LENGTH = 9;

/** Solo dígitos, hasta 9. */
export const sanitizeUid = (raw: string): string => raw.replace(/\D/g, "").slice(0, UID_LENGTH);

/** Lo que falta corregir de lo escrito en el campo de UID; null si está bien o todavía no se escribió nada. */
export function uidProblem(value: string): string | null {
  if (value === "") return null;
  if (value.startsWith("0")) return "El UID no empieza con 0.";
  const missing = UID_LENGTH - value.length;
  if (missing === 1) return "El UID tiene 9 dígitos: te falta 1.";
  if (missing > 1) return `El UID tiene 9 dígitos: te faltan ${missing}.`;
  return null;
}

/** "5 guardados · 3 de Enka · 2 a mano". */
export function characterCounts(list: readonly PlayerCharacter[]): string {
  if (list.length === 0) return "Ninguno guardado";
  const enka = list.filter((p) => p.source === "enka").length;
  const manual = list.length - enka;
  return [
    `${list.length} ${list.length === 1 ? "guardado" : "guardados"}`,
    enka > 0 && `${enka} de Enka`,
    manual > 0 && `${manual} a mano`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Cuántos vinieron de Enka y cuántos se cargaron a mano. */
export function sourceCounts(list: readonly Pick<PlayerCharacter, "source">[]): { enka: number; manual: number } {
  const enka = list.filter((p) => p.source === "enka").length;
  return { enka, manual: list.length - enka };
}

/** "Nv 80 · E1". */
export const levelLine = (p: Pick<PlayerCharacter, "level" | "eidolon">): string => `Nv ${p.level} · E${p.eidolon}`;

/**
 * Un personaje de Enka cuya última actualización es anterior a la última sincronización ya no vino en
 * ella: dejó de mostrarse en la vitrina del juego (R11). Sin fechas no se afirma nada.
 */
export function isGoneFromShowcase(character: Pick<PlayerCharacter, "source" | "updatedAt">, syncedAt: string | null): boolean {
  if (character.source !== "enka" || !character.updatedAt || !syncedAt) return false;
  const updated = Date.parse(character.updatedAt);
  const synced = Date.parse(syncedAt);
  return Number.isFinite(updated) && Number.isFinite(synced) && updated < synced;
}

/** Segundos que faltan hasta `iso`, redondeando hacia arriba; 0 si ya pasó o no es una fecha. */
export function secondsUntil(iso: string | null, nowMs: number): number {
  if (!iso) return 0;
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / 1000));
}

/** "0:41", "2:05". */
export function countdownText(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

interface InstantOptions {
  now: number;
  /** Sin zona, la del navegador. */
  timeZone?: string;
  withTime?: boolean;
}

const dayKey = (date: Date, timeZone: string | undefined) =>
  date.toLocaleDateString("en-CA", { timeZone });

/** "30 dic" o, con hora, "hoy, 14:05" / "30 dic, 14:05"; null si no es una fecha. */
export function formatInstant(iso: string, { now, timeZone, withTime = false }: InstantOptions): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone }).replace(".", "");
  if (!withTime) return day;
  const time = date.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });
  const sameDay = dayKey(date, timeZone) === dayKey(new Date(now), timeZone);
  return `${sameDay ? "hoy" : day}, ${time}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const HIDDEN_SHOWCASE =
  "No vimos personajes en tu vitrina. En el juego abrí Perfil → Vitrina de personajes y elegí cuáles mostrar; después volvé y sincronizá. No borramos nada de lo que ya tenías guardado.";

/**
 * Qué se le dice a la persona cuando una verificación o una sincronización salió bien (R9, R16, R33).
 * Enka es la fuente de verdad: si pisó personajes cargados a mano con otra build, se nombran. El aviso
 * solo suma texto al final: nada se mueve (L11).
 */
export function outcomeMessage(
  kind: "verify" | "sync",
  outcome: { shown: boolean; saved: number; replaced: readonly ReplacedCharacter[] },
): { tone: NoticeTone; text: string } {
  const { shown, saved, replaced } = outcome;
  if (!shown) {
    return {
      tone: "info",
      text: kind === "verify" ? `Verificado. ${HIDDEN_SHOWCASE}` : HIDDEN_SHOWCASE,
    };
  }
  const head =
    saved === 0
      ? kind === "verify"
        ? "Verificado."
        : "Sincronizamos: no había personajes para guardar."
      : kind === "verify"
        ? `Verificado. Traímos ${plural(saved, "personaje", "personajes")} en el mismo paso.`
        : `Sincronizamos ${plural(saved, "personaje", "personajes")}.`;
  const names = replaced.map((r) => r.name ?? `personaje ${r.characterId}`).join(", ");
  const kept = replaced.length === 0 ? "" : ` Enka reemplazó lo que habías cargado a mano en: ${names}.`;
  return { tone: "ok", text: head + kept };
}

export type RemovalKind = "manual" | "gone" | "returns";

/**
 * Qué decirle antes de quitar un personaje (R23): si vino de Enka y todavía se muestra en la vitrina,
 * vuelve en la próxima sincronización. Sin una sincronización registrada no se puede saber, así que se
 * avisa lo más prudente.
 */
export function removalKind(
  character: Pick<PlayerCharacter, "source" | "updatedAt">,
  syncedAt: string | null,
): RemovalKind {
  if (character.source === "manual") return "manual";
  return isGoneFromShowcase(character, syncedAt) ? "gone" : "returns";
}

/** Mejoras de un substat como las cuenta el juego: la aparición inicial no es una mejora. */
export function upgradesText(count: number): string {
  const upgrades = Math.max(0, count - 1);
  if (upgrades === 0) return "Sin mejoras";
  return upgrades === 1 ? "1 mejora" : `${upgrades} mejoras`;
}

/** Título de una tarjeta; sin datos del catálogo, el aviso y el id (nunca se inventa un nombre). */
export function displayName(character: Pick<PlayerCharacter, "name" | "id">): { title: string; subtitle: string | null } {
  return character.name
    ? { title: character.name, subtitle: null }
    : { title: "Sin datos todavía", subtitle: `Personaje ${character.id}` };
}

/** Texto de la vitrina vacía (R16), también usado como aviso fijo de la lista vacía. */
export const HIDDEN_SHOWCASE_TEXT = HIDDEN_SHOWCASE;

/** El más tardío de dos instantes ISO, o null si no hay ninguno. */
export function latestInstant(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}
