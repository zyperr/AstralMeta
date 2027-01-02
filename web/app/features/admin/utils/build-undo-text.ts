import type { BuildPriority } from "../interfaces/publish.interface";
import type { UndoRecord, UndoResult } from "./build-draft";
import { BUILD_PRIORITIES } from "./publish-request";

/** Cómo se nombra lo de una sección: "conos de luz" / "cono de luz". */
export interface SectionNouns {
  plural: string;
  singular: string;
}

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

/** Lo que el aviso de deshacer cuenta que se hizo. */
export function undoSummary(record: UndoRecord, nouns: SectionNouns, nameOf: (id: number) => string): string {
  if (record.type === "add") {
    const byPriority = BUILD_PRIORITIES.map((priority: BuildPriority) => ({
      priority,
      total: record.added.filter((entry) => entry.priority === priority).length,
    }))
      .filter(({ total }) => total > 0)
      .map(({ priority, total }) => `${total} en ${priority}`)
      .join(", ");
    const what = record.added.length === 1 ? nouns.singular : nouns.plural;
    return `Agregaste ${record.added.length} ${what}: ${byPriority}.`;
  }
  if (record.type === "remove") {
    const [first] = record.removed;
    if (record.removed.length === 1) {
      return `Quitaste ${first.item.name} (prioridad ${first.item.priority}${first.item.note.trim() ? ", con nota" : ""}).`;
    }
    return `Quitaste ${record.removed.length} ${nouns.plural}: ${record.removed.map(({ item }) => item.name).join(", ")}.`;
  }
  return `Pasaste ${nameOf(record.id)} de la prioridad ${record.from.priority} a la ${record.to.priority}.`;
}

/** Lo que se dice después de tocar Deshacer, con lo que no se pudo revertir. */
export function undoOutcome(record: UndoRecord, result: UndoResult, nameOf: (id: number) => string): string {
  if (result.applied === 0) {
    return result.reason === "full"
      ? "No se pudo deshacer: la build ya está en el máximo de recomendaciones. Quitá alguna y probá de nuevo."
      : "Ya no se puede deshacer: lo cambiaste después.";
  }
  const kept =
    result.skipped > 0
      ? ` ${count(result.skipped, "quedó", "quedaron")} como estaba${result.skipped === 1 ? "" : "n"} porque ${result.skipped === 1 ? "lo" : "los"} cambiaste después.`
      : "";
  if (record.type === "add") return `Deshiciste el agregado: ${count(result.applied, "ítem quitado", "ítems quitados")}.${kept}`;
  if (record.type === "remove") {
    return `Restauraste ${record.removed.length === 1 ? nameOf(record.removed[0].item.id) : `${result.applied} recomendaciones`}.${kept}`;
  }
  return `${nameOf(record.id)} volvió a prioridad ${record.from.priority}.`;
}
