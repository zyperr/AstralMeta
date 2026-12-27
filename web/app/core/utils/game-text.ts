import type { ElementId } from "./game.meta";

/**
 * Texto del juego (habilidades, pasivas de conos de luz, eidolones…).
 * Es el único lugar que conoce los marcadores del juego: #N[i] / #N[fK] (con "%" opcional),
 * {F#…}{M#…} (género del Trazacaminos) y las etiquetas <color>, <unbreak>, <u>…
 */

export type GameToken =
  | { kind: "text"; text: string }
  | {
      kind: "value";
      text: string;
      /** true si vino de un marcador (cambia con el nivel o la superposición). */
      dynamic: boolean;
    }
  | { kind: "damage"; text: string; element: ElementId };

/** Una línea del texto (separadas por \n). Una línea vacía es []. */
export type GameLine = GameToken[];

export type Gender = "male" | "female";

export interface GameTextOptions {
  /** Términos que se dejan como texto aunque lleven números (p. ej. el nombre del personaje). */
  protectedTerms?: string[];
  /** Género del Trazacaminos para {F#…}{M#…}. Por defecto "male". */
  gender?: Gender;
}

/** "Daño de Rayo" → elemento. Las claves van en minúsculas. */
const DAMAGE_ELEMENTS: Record<string, ElementId> = {
  físico: "physical",
  fuego: "fire",
  hielo: "ice",
  rayo: "thunder",
  viento: "wind",
  cuántico: "quantum",
  imaginario: "imaginary",
};

const NO_WORD_BEFORE = "(?<![\\p{L}\\p{N}])";
const NO_WORD_AFTER = "(?![\\p{L}\\p{N}])";

// Grupos: 1-3 marcador (índice, formato, %), 4 elemento del daño, 5 número literal.
const TOKEN_SOURCE = [
  "#(\\d+)\\[(i|f\\d+)\\](%?)",
  `${NO_WORD_BEFORE}Daño\\s+(?:de\\s+)?(${Object.keys(DAMAGE_ELEMENTS).join("|")})${NO_WORD_AFTER}`,
  `${NO_WORD_BEFORE}(\\d+(?:[.,]\\d+)?(?:/\\d+(?:[.,]\\d+)?)*%?)${NO_WORD_AFTER}`,
].join("|");

/** Etiquetas de formato del juego: <color=#f29e38ff>, </color>, <unbreak>, <u>, <i>, <b>… */
const GAME_TAGS = /<\/?(?:color|unbreak|u|i|b)(?:=[^>]*)?>/gi;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Los valores del juego llegan a tener más, pero siempre por reparto entre niveles (40,625). */
const MAX_DECIMALS = 2;

/**
 * Formatea un parámetro del juego (sin el "%"). `percent` multiplica por 100. El formato indica los
 * decimales mínimos: si el valor tiene más, se muestran, porque un 12,5% no es ni 12% ni 13%.
 */
export function formatGameParam(
  value: number,
  format: "i" | `f${number}`,
  percent: boolean,
): string {
  const v = percent ? value * 100 : value;
  const decimals = format === "i" ? 0 : Number(format.slice(1));
  return v.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: Math.max(decimals, MAX_DECIMALS),
    useGrouping: false,
  });
}

/** Resuelve los marcadores de género ({F#la}{M#el} → el; los sueltos se quedan o se quitan). */
function resolveGender(desc: string, gender: Gender): string {
  const male = gender === "male";
  return desc
    .replace(/\{F#([^}]*)\}\{M#([^}]*)\}/g, (_all, f: string, m: string) => (male ? m : f))
    .replace(/\{F#([^}]*)\}/g, (_all, f: string) => (male ? "" : f))
    .replace(/\{M#([^}]*)\}/g, (_all, m: string) => (male ? m : ""));
}

/** Quita las etiquetas de formato del juego y resuelve el género. */
function cleanDesc(desc: string, gender: Gender = "male"): string {
  return resolveGender(desc.replace(GAME_TAGS, ""), gender);
}

function pushText(line: GameLine, text: string): void {
  if (!text) return;
  const last = line[line.length - 1];
  if (last && last.kind === "text") last.text += text;
  else line.push({ kind: "text", text });
}

function parseLine(
  line: string,
  params: readonly number[] | undefined,
  protectedRegex: RegExp | null,
): GameLine {
  const out: GameLine = [];
  const re = new RegExp(
    protectedRegex ? `${protectedRegex.source}|${TOKEN_SOURCE}` : TOKEN_SOURCE,
    "giu",
  );
  // Si hay términos protegidos, ocupan el grupo 1 y desplazan los demás.
  const offset = protectedRegex ? 1 : 0;

  let last = 0;
  for (const m of line.matchAll(re)) {
    const start = m.index ?? 0;
    pushText(out, line.slice(last, start));
    last = start + m[0].length;

    if (offset === 1 && m[1] !== undefined) {
      pushText(out, m[0]);
    } else if (m[1 + offset] !== undefined) {
      const value = params?.[Number(m[1 + offset]) - 1];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        pushText(out, "—");
      } else {
        const format = m[2 + offset] as "i" | `f${number}`;
        const percent = m[3 + offset] === "%";
        const text = formatGameParam(value, format, percent) + (percent ? "%" : "");
        out.push({ kind: "value", text, dynamic: true });
      }
    } else if (m[4 + offset] !== undefined) {
      const element = DAMAGE_ELEMENTS[m[4 + offset].toLowerCase()];
      if (element) out.push({ kind: "damage", text: m[0], element });
      else pushText(out, m[0]);
    } else {
      out.push({ kind: "value", text: m[5 + offset], dynamic: false });
    }
  }
  pushText(out, line.slice(last));
  return out;
}

/**
 * Divide un texto del juego en líneas de tokens para resaltar valores y daño elemental.
 * `params` es la fila plana del nivel o superposición elegido (#1 → params[0]); puede faltar.
 */
export function parseGameText(
  desc: string,
  params: readonly number[] | undefined,
  options?: GameTextOptions,
): GameLine[] {
  const terms = (options?.protectedTerms ?? [])
    .filter((t) => t.trim().length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const protectedRegex = terms.length ? new RegExp(`(${terms.join("|")})`, "iu") : null;

  return cleanDesc(desc, options?.gender)
    .split(/\r?\n/)
    .map((line) => (line === "" ? [] : parseLine(line, params, protectedRegex)));
}

/** Marcador del nombre del jugador en los textos del juego. */
const NICKNAME_MARKER = /\{NICKNAME\}/g;
/** Nombre con el que se muestra al jugador (el Trazacaminos). */
const PLAYER_DISPLAY_NAME = "Trazacaminos";

/** Cambia {NICKNAME} por el nombre del jugador sin tocar el resto del texto. */
export function resolveNickname(text: string): string {
  return text.replace(NICKNAME_MARKER, PLAYER_DISPLAY_NAME);
}

/**
 * Texto narrativo (introducción del personaje) en párrafos sin marcadores: quita las etiquetas,
 * resuelve el género y {NICKNAME}, y divide por saltos de línea. No resalta valores.
 */
export function gameTextToParagraphs(
  text: string,
  options?: { gender?: Gender },
): string[] {
  return resolveNickname(cleanDesc(text, options?.gender ?? "male"))
    .split(/\r?\n|\\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);
}

const VALUE_MARKER = String.raw`#\d+\[(?:i|f\d+)\]%?`;

/** Indica si el texto tiene marcadores de valores (#1[i], #2[f1]%). */
export function hasValueMarkers(desc: string): boolean {
  return new RegExp(VALUE_MARKER).test(desc);
}

/**
 * Texto sin marcadores ni etiquetas, con el género resuelto. Sirve para indexar búsquedas:
 * los marcadores #N[..] se omiten porque su valor depende del nivel.
 */
export function gameTextToPlain(desc: string, options?: GameTextOptions): string {
  return cleanDesc(desc, options?.gender)
    .replace(new RegExp(VALUE_MARKER, "g"), "")
    .replace(/\s+/g, " ")
    .trim();
}
