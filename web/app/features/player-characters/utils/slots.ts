import { RELIC_SLOT_LABEL, type RelicSlot } from "../../../core/utils/game.meta";
import type { PlayerCharacter } from "../interfaces/player-character.interface";

export type SlotId = RelicSlot | "cone" | "traces" | "eidolons";

/** Orden de lectura del escenario: las seis piezas, y después el cono, las trazas y los Eidolones. */
export const SLOT_ORDER: readonly SlotId[] = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT", "cone", "traces", "eidolons"];

export const SLOT_TITLE: Record<SlotId, string> = {
  HEAD: "Cabeza",
  HAND: "Manos",
  BODY: "Torso",
  FOOT: "Pies",
  NECK: "Esfera planar",
  OBJECT: "Cuerda de enlace",
  cone: "Cono de luz",
  traces: "Trazas",
  eidolons: "Eidolones",
};

/** Rótulo corto bajo cada ranura. */
export const SLOT_LABEL: Record<SlotId, string> = {
  ...RELIC_SLOT_LABEL,
  cone: "Cono",
  traces: "Trazas",
  eidolons: "Eidolones",
};

/** La ranura anterior (-1) o siguiente (+1); da la vuelta. */
export function neighborSlot(slot: SlotId, delta: 1 | -1): SlotId {
  const index = SLOT_ORDER.indexOf(slot);
  return SLOT_ORDER[(index + delta + SLOT_ORDER.length) % SLOT_ORDER.length];
}

/** Lo que dice la ranura, para su nombre accesible. Nunca inventa un dato. */
export function slotSummary(character: PlayerCharacter, slot: SlotId): string {
  if (slot === "cone") {
    const cone = character.lightCone;
    if (!cone) return "sin cono";
    const name = cone.name ?? `sin datos todavía (cono ${cone.id})`;
    return `${name}, nivel ${cone.level}, S${cone.superimposition}`;
  }
  if (slot === "traces") {
    const count = character.traces.length;
    return count === 0 ? "sin trazas guardadas" : `${count} ${count === 1 ? "traza guardada" : "trazas guardadas"}`;
  }
  if (slot === "eidolons") {
    return character.eidolon === 0 ? "sin Eidolones" : `Eidolón ${character.eidolon} de 6`;
  }
  const relic = character.relics.find((r) => r.slot === slot);
  if (!relic) return "vacía";
  const name = relic.name ?? `sin datos todavía (pieza ${relic.id})`;
  return `${name}, +${relic.level}`;
}

/** En el editor, el nivel es una ranura más (el botón "Nv 80" junto al nombre). */
export type EditorSlotId = SlotId | "level";

/** Orden de las flechas ‹ › del editor: nivel, cono, las seis piezas, trazas y Eidolones. */
export const EDITOR_SLOT_ORDER: readonly EditorSlotId[] = ["level", "cone", "HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT", "traces", "eidolons"];

export const EDITOR_SLOT_TITLE: Record<EditorSlotId, string> = { ...SLOT_TITLE, level: "Nivel" };

export function neighborEditorSlot(slot: EditorSlotId, delta: 1 | -1): EditorSlotId {
  const index = EDITOR_SLOT_ORDER.indexOf(slot);
  return EDITOR_SLOT_ORDER[(index + delta + EDITOR_SLOT_ORDER.length) % EDITOR_SLOT_ORDER.length];
}

/** Lo que dice la ranura en el editor, para su nombre accesible. */
export function editorSlotSummary(character: PlayerCharacter, slot: EditorSlotId): string {
  if (slot === "level") return `nivel ${character.level}, ascensión ${character.promotion}`;
  if (slot === "traces") {
    const count = character.traces.length;
    return count === 0 ? "sin trazas activas" : `${count} ${count === 1 ? "traza activa" : "trazas activas"}`;
  }
  return slotSummary(character, slot);
}
