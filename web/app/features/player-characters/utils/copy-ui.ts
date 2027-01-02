import type { CharacterDraft, DraftRelic } from "../interfaces/character-editor.interface";
import { isDraftDirty } from "./character-draft";

/**
 * Reglas de la interfaz de copiar reliquias que no se pueden probar sin DOM (T14), como funciones puras.
 */

export type CopyFocusTarget = { kind: "heading" } | { kind: "row"; characterId: number } | null;

/**
 * A dónde va el foco en el diálogo de "Copiar el set" cuando cambia de pantalla (JD-A3-003): al encabezado de la
 * confirmación al entrar en ella, y de vuelta en la lista a la fila del personaje que se había elegido. Sin haber
 * elegido nada (al abrir el diálogo) no se mueve: lo maneja el diálogo.
 */
export function copyFocusTarget({ confirming, chosenId }: { confirming: boolean; chosenId: number | null }): CopyFocusTarget {
  if (confirming) return { kind: "heading" };
  return chosenId === null ? null : { kind: "row", characterId: chosenId };
}

/**
 * Al guardar bien, el aviso de la copia y "Deshacer" se quitan solo si el borrador sigue como se mandó. Si cambió
 * mientras se guardaba (por ejemplo, se copió un set en el medio), lo copiado todavía no está guardado: el aviso
 * sigue diciendo la verdad y "Deshacer" sigue volviendo al estado de antes de esa copia (JD-A3-004).
 */
export const keepCopyNoteAfterSave = (sent: CharacterDraft, current: CharacterDraft): boolean => isDraftDirty(current, sent);

/** La nota "Copiaste la pieza de…" de una ranura: la pieza copiada y la vuelta de copia de set en que se hizo. */
export interface PieceNote {
  text: string;
  copiedId: number;
  epoch: number;
}

/**
 * La nota vale mientras la ranura siga con la pieza copiada (se le puede cambiar el nivel o los stats, sigue siendo
 * la copia) y no haya habido después otra copia o un "Deshacer" del set, que reemplazan piezas por fuera (JD-A3-006).
 */
export const pieceNoteVisible = (note: PieceNote | null, current: DraftRelic | undefined, epoch: number): boolean =>
  note !== null && current !== undefined && current.id === note.copiedId && note.epoch === epoch;
