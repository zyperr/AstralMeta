import type { PublishRequest } from "../interfaces/publish.interface";
import type { SummaryDraft, SummaryList } from "../interfaces/summary-draft.interface";
import { MAX_SUMMARY_POINTS } from "./publish-request";

/** Mantener sincronizado con backend/src/summaries/summaries.constants.ts. */
export const MAX_SUMMARY_POINT_LENGTH = 80;

const KNOWN_FIELDS = ["pros", "cons", "patch", "updated_at"];
/** Un <input> borra los saltos de línea, y lo demás no se ve. */
const UNEDITABLE = /[\p{Cc}\u2028\u2029]/u;

const LISTS: readonly { key: SummaryList; one: string; many: string }[] = [
  { key: "pros", one: "Pro", many: "pros" },
  { key: "cons", one: "Contra", many: "contras" },
];

type Fields = Record<string, unknown>;

export type SummaryRead = { ok: true; draft: SummaryDraft } | { ok: false; reasons: string[] };

const BAD_SHAPE: SummaryRead = {
  ok: false,
  reasons: ["El resumen guardado no tiene la estructura esperada."],
};

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTexts(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Cuenta como class-validator: un par sustituto vale 1 y el selector de variante no cuenta. */
export function pointLength(text: string): number {
  const selectors = text.match(/[^\uFE0F\uFE0E][\uFE0F\uFE0E]/g)?.length ?? 0;
  return [...text].length - selectors;
}

function pointReason(label: string, text: string): string | null {
  if (!text.trim()) return `${label} está vacío.`;
  if (UNEDITABLE.test(text)) return `${label} tiene saltos de línea o caracteres de control.`;
  if (pointLength(text) > MAX_SUMMARY_POINT_LENGTH) {
    return `${label} supera los ${MAX_SUMMARY_POINT_LENGTH} caracteres.`;
  }
  return null;
}

/**
 * Lee el resumen del personaje completo. Publicar lo reemplaza entero, así que si hay algo que el
 * editor no puede representar no devuelve un borrador sino los motivos.
 */
export function readSummaryDraft(raw: unknown): SummaryRead {
  if (!isFields(raw) || !("summary" in raw)) return BAD_SHAPE;
  const { summary } = raw;
  if (summary === null) return { ok: true, draft: { patch: "", pros: [], cons: [] } };
  if (!isFields(summary)) return BAD_SHAPE;
  const { patch, pros, cons } = summary;
  if (typeof patch !== "string" || !isTexts(pros) || !isTexts(cons)) return BAD_SHAPE;

  const reasons = Object.keys(summary)
    .filter((field) => !KNOWN_FIELDS.includes(field))
    .map((field) => `Tiene un campo desconocido: ${field}.`);
  const draft = { patch, pros, cons };
  for (const { key, one, many } of LISTS) {
    if (draft[key].length > MAX_SUMMARY_POINTS) {
      reasons.push(`Tiene más de ${MAX_SUMMARY_POINTS} ${many}.`);
    }
    draft[key].forEach((text, index) => {
      const reason = pointReason(`${one} ${index + 1}`, text);
      if (reason) reasons.push(reason);
    });
  }
  return reasons.length > 0 ? { ok: false, reasons } : { ok: true, draft };
}

export function normalizeSummary({ patch, pros, cons }: SummaryDraft): SummaryDraft {
  // Un texto pegado puede traer tabulaciones: guardadas, bloquearían el editor (ver UNEDITABLE).
  const clean = (list: string[]) =>
    list.map((text) => text.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim()).filter(Boolean);
  return { patch, pros: clean(pros), cons: clean(cons) };
}

export function isSummaryEmpty({ pros, cons }: SummaryDraft): boolean {
  return pros.length === 0 && cons.length === 0;
}

export function clearSummary(draft: SummaryDraft): SummaryDraft {
  return { ...draft, pros: [], cons: [] };
}

/** Lo que la API rechazaría, con un mensaje claro antes de publicar. */
export function summaryError(draft: SummaryDraft): string | null {
  for (const { key, one, many } of LISTS) {
    const texts = draft[key].map((text) => text.trim());
    // Misma comparación que el backend: sin distinguir mayúsculas, pero sí tildes.
    if (new Set(texts.map((text) => text.toLowerCase())).size < texts.length) {
      return `Hay ${many} repetidos. Cambia o quita uno.`;
    }
    const long = texts.findIndex((text) => pointLength(text) > MAX_SUMMARY_POINT_LENGTH);
    if (long !== -1) {
      return `${one} ${long + 1} supera los ${MAX_SUMMARY_POINT_LENGTH} caracteres. Acórtalo.`;
    }
  }
  return null;
}

export function toSummaryRequest(
  characterId: number,
  { patch, pros, cons }: SummaryDraft,
  version: string,
): PublishRequest {
  return { target: { kind: "summary", characterId }, version, body: { patch, pros, cons } };
}

export function addPoint(draft: SummaryDraft, list: SummaryList): SummaryDraft {
  if (draft[list].length >= MAX_SUMMARY_POINTS) return draft;
  return { ...draft, [list]: [...draft[list], ""] };
}

export function setPoint(
  draft: SummaryDraft,
  list: SummaryList,
  index: number,
  text: string,
): SummaryDraft {
  return { ...draft, [list]: draft[list].map((current, i) => (i === index ? text : current)) };
}

export function removePoint(draft: SummaryDraft, list: SummaryList, index: number): SummaryDraft {
  return { ...draft, [list]: draft[list].filter((_, i) => i !== index) };
}
