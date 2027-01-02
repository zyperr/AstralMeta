import { RELIC_SLOT_LABEL, type RelicSlot } from "../../../core/utils/game.meta";
import type { BuildProblem } from "./build-rules";
import type { EditorSlotId } from "./slots";

export interface EditorIssue extends BuildProblem {
  slot: EditorSlotId;
}

const RELIC_SLOTS = Object.keys(RELIC_SLOT_LABEL);

/**
 * A qué ranura lleva cada `campo` del servidor (`trazas.1102202`, `reliquias.BODY.principal`…): el aviso
 * de problemas lleva a cada uno (L18). Un campo que no se reconoce cae en el nivel, que siempre está a mano.
 */
export function slotOfField(campo: string): EditorSlotId {
  const [head, second] = campo.split(".");
  if (head === "reliquias") return second && RELIC_SLOTS.includes(second) ? (second as RelicSlot) : "level";
  if (head === "conoDeLuz") return "cone";
  if (head === "trazas" || head === "mejoradoId") return "traces";
  if (head === "eidolon") return "eidolons";
  return "level";
}

/** Los problemas con su ranura, sin repetir el mismo texto sobre el mismo campo. */
export function toIssues(problems: readonly BuildProblem[]): EditorIssue[] {
  const seen = new Set<string>();
  return problems.flatMap((problem) => {
    const key = `${problem.campo}\u0000${problem.mensaje}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...problem, slot: slotOfField(problem.campo) }];
  });
}

export const withSlotIssues = (issues: readonly EditorIssue[], slot: EditorSlotId): EditorIssue[] =>
  issues.filter((issue) => issue.slot === slot);
