import { describe, expect, it } from "vitest";
import type { SummaryDraft } from "../interfaces/summary-draft.interface";
import { parsePublishRequest } from "./publish-request";
import {
  addPoint,
  clearSummary,
  isSummaryEmpty,
  normalizeSummary,
  pointLength,
  readSummaryDraft,
  removePoint,
  setPoint,
  summaryError,
  toSummaryRequest,
} from "./summary-draft";

const draft = (over: Partial<SummaryDraft> = {}): SummaryDraft => ({
  patch: "3.8",
  pros: [],
  cons: [],
  ...over,
});
const stored = (over: Record<string, unknown> = {}) => ({
  id: 1001,
  summary: { pros: ["a"], cons: ["b"], patch: "3.8", updated_at: "2026-12-01T00:00:00Z", ...over },
});

function reasons(raw: unknown): string[] {
  const result = readSummaryDraft(raw);
  if (result.ok) throw new Error("se esperaba un resumen bloqueado");
  expect(result.reasons.length).toBeGreaterThan(0);
  return result.reasons;
}

describe("readSummaryDraft", () => {
  it("sin resumen abre un borrador vacío", () => {
    expect(readSummaryDraft({ id: 1001, summary: null })).toEqual({
      ok: true,
      draft: draft({ patch: "" }),
    });
  });

  it("lee el resumen guardado", () => {
    expect(readSummaryDraft(stored())).toEqual({
      ok: true,
      draft: draft({ pros: ["a"], cons: ["b"] }),
    });
  });

  it("representa los repetidos y el máximo admitido", () => {
    const pros = ["x", "x", "y".repeat(80), "💥".repeat(80)];
    expect(readSummaryDraft(stored({ pros })).ok).toBe(true);
  });

  it.each([
    ["un campo desconocido", { score: 1 }, "score"],
    ["más de 4 pros", { pros: ["1", "2", "3", "4", "5"] }, "4 pros"],
    ["más de 4 contras", { cons: ["1", "2", "3", "4", "5"] }, "4 contras"],
    ["un punto de 81 caracteres", { pros: ["y".repeat(81)] }, "Pro 1"],
    ["un punto vacío", { cons: ["a", ""] }, "Contra 2"],
    ["un punto de solo espacios", { pros: ["   "] }, "Pro 1"],
    ["un salto de línea", { pros: ["a\nb"] }, "Pro 1"],
    ["un carácter de control", { cons: ["a\u0007b"] }, "Contra 1"],
    ["un separador de línea", { cons: ["a\u2028b"] }, "Contra 1"],
  ])("bloquea %s y lo dice", (_, over, mention) => {
    expect(reasons(stored(over)).join(" ")).toContain(mention);
  });

  it.each([
    undefined,
    null,
    "x",
    {},
    { summary: "x" },
    { summary: [] },
    stored({ pros: "a" }),
    stored({ cons: [1] }),
    stored({ patch: null }),
  ])("bloquea la estructura inesperada %j", (raw) => {
    reasons(raw);
  });
});

describe("normalizeSummary e isSummaryEmpty", () => {
  it("recorta y quita las filas vacías", () => {
    expect(normalizeSummary(draft({ pros: [" a ", "", "  "], cons: [""] }))).toEqual(
      draft({ pros: ["a"] }),
    );
  });

  it("cambia tabulaciones y caracteres de control por un espacio: el editor no podría reabrirlos", () => {
    const clean = normalizeSummary(draft({ pros: ["uno\tdos\u2028tres\u0007"] }));
    expect(clean.pros).toEqual(["uno dos tres"]);
    expect(readSummaryDraft({ summary: clean })).toEqual({ ok: true, draft: clean });
  });

  it("solo está vacío sin pros ni contras", () => {
    expect(isSummaryEmpty(draft())).toBe(true);
    expect(isSummaryEmpty(draft({ cons: ["a"] }))).toBe(false);
  });
});

describe("summaryError", () => {
  it.each([
    [{ pros: ["Daño alto", " daño ALTO "] }, "Hay pros repetidos. Cambia o quita uno."],
    [{ cons: ["a", "A"] }, "Hay contras repetidos. Cambia o quita uno."],
  ])("rechaza repetidos en la misma lista: %j", (over, message) => {
    expect(summaryError(draft(over))).toBe(message);
  });

  it("no quita tildes ni compara entre listas", () => {
    expect(summaryError(draft({ pros: ["dano", "daño"], cons: ["daño"] }))).toBeNull();
  });

  it("rechaza un punto de más de 80 caracteres", () => {
    expect(summaryError(draft({ pros: ["y".repeat(81)] }))).toContain("80");
    expect(summaryError(draft({ pros: ["y".repeat(80)] }))).toBeNull();
  });
});

describe("pointLength", () => {
  it.each([
    ["", 0],
    ["abc", 3],
    ["💥", 1],
    // Igual que validator: el selector de variante no cuenta.
    ["⚔️", 1],
  ])("%j mide %i", (text, expected) => {
    expect(pointLength(text)).toBe(expected);
  });
});

describe("toSummaryRequest", () => {
  it("arma un pedido que la Server Action acepta", () => {
    const value = draft({ pros: ["a"] });
    const request = toSummaryRequest(1001, value, "a".repeat(64));
    expect(request).toEqual({
      target: { kind: "summary", characterId: 1001 },
      version: "a".repeat(64),
      body: { patch: "3.8", pros: ["a"], cons: [] },
    });
    expect(parsePublishRequest(request).ok).toBe(true);
  });
});

describe("operaciones de lista", () => {
  it("agrega hasta 4 sin mutar", () => {
    const start = draft({ pros: ["a", "b", "c"] });
    const full = addPoint(start, "pros");
    expect(full.pros).toEqual(["a", "b", "c", ""]);
    expect(addPoint(full, "pros")).toBe(full);
    expect(start.pros).toHaveLength(3);
  });

  it("cambia y quita solo el punto indicado", () => {
    const start = draft({ cons: ["a", "b"] });
    expect(setPoint(start, "cons", 1, "z").cons).toEqual(["a", "z"]);
    expect(removePoint(start, "cons", 0).cons).toEqual(["b"]);
    expect(start.cons).toEqual(["a", "b"]);
  });
});

describe("clearSummary", () => {
  it("quita pros y contras y conserva el parche", () => {
    expect(clearSummary(draft({ pros: ["Uno"], cons: ["Dos"] }))).toEqual(draft());
  });
});
