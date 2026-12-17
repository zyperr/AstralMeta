import type { ElementId } from "../../../core/utils/game.meta";

export type DescToken =
  | { kind: "text"; text: string }
  | {
      kind: "value";
      text: string;
      /** true si vino de un placeholder (cambia con el nivel). */
      dynamic: boolean;
    }
  | { kind: "damage"; text: string; element: ElementId };

/** Una línea de la descripción (separadas por \n). Una línea vacía es []. */
export type DescLine = DescToken[];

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

// Grupos: 1-3 placeholder (índice, formato, %), 4 elemento del daño, 5 número literal.
const TOKEN_SOURCE = [
  "#(\\d+)\\[(i|f\\d+)\\](%?)",
  `${NO_WORD_BEFORE}Daño\\s+(?:de\\s+)?(${Object.keys(DAMAGE_ELEMENTS).join("|")})${NO_WORD_AFTER}`,
  `${NO_WORD_BEFORE}(\\d+(?:[.,]\\d+)?(?:/\\d+(?:[.,]\\d+)?)*%?)${NO_WORD_AFTER}`,
].join("|");

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Formatea un parámetro de la habilidad (sin el "%"). `percent` multiplica por 100. */
export function formatSkillParam(
  value: number,
  format: "i" | `f${number}`,
  percent: boolean,
): string {
  const v = percent ? value * 100 : value;
  if (format === "i") {
    // Mismo criterio que formatStat: trunca, con tolerancia al error de coma flotante.
    return String(Math.floor(v + 1e-9));
  }
  const decimals = Number(format.slice(1));
  return v.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  });
}

/** Resuelve los marcadores de género del Trazacaminos ({F#la}{M#el} → el). */
function resolveGender(desc: string): string {
  return desc
    .replace(/\{F#[^}]*\}\{M#([^}]*)\}/g, "$1")
    .replace(/\{F#[^}]*\}/g, "")
    .replace(/\{M#([^}]*)\}/g, "$1");
}

function pushText(line: DescLine, text: string): void {
  if (!text) return;
  const last = line[line.length - 1];
  if (last && last.kind === "text") last.text += text;
  else line.push({ kind: "text", text });
}

function parseLine(
  line: string,
  levelParams: number[] | undefined,
  protectedRegex: RegExp | null,
): DescLine {
  const out: DescLine = [];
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
      const value = levelParams?.[Number(m[1 + offset]) - 1];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        pushText(out, "—");
      } else {
        const format = m[2 + offset] as "i" | `f${number}`;
        const percent = m[3 + offset] === "%";
        const text = formatSkillParam(value, format, percent) + (percent ? "%" : "");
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
 * Divide la descripción de una habilidad en líneas de tokens para resaltar valores y daño elemental.
 * `levelParams` es la fila de params del nivel elegido (puede faltar).
 * `protectedTerms` (p. ej. el nombre del personaje) se dejan como texto aunque lleven números.
 */
export function parseSkillDescription(
  desc: string,
  levelParams: number[] | undefined,
  options?: { protectedTerms?: string[] },
): DescLine[] {
  const terms = (options?.protectedTerms ?? [])
    .filter((t) => t.trim().length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const protectedRegex = terms.length ? new RegExp(`(${terms.join("|")})`, "iu") : null;

  return resolveGender(desc)
    .split(/\r?\n/)
    .map((line) => (line === "" ? [] : parseLine(line, levelParams, protectedRegex)));
}
