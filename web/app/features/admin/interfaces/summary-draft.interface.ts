/** Lo que se edita en el resumen; las listas pueden tener filas vacías mientras se escribe. */
export interface SummaryDraft {
  patch: string;
  pros: string[];
  cons: string[];
}

export type SummaryList = "pros" | "cons";
