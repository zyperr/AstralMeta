import type { CharacterDraft, EditorCatalog, EditorCone } from "../interfaces/character-editor.interface";
import type { PlayerCharacter, PlayerLightCone } from "../interfaces/player-character.interface";
import { toPutBody } from "./character-draft";
import type { EditorIssue } from "./editor-issues";
import type { EditorSlotId } from "./slots";

interface ViewInput {
  draft: CharacterDraft;
  catalog: EditorCatalog;
  /** Los conos de la vía del personaje. */
  cones: readonly EditorCone[];
  /** El personaje como estaba guardado, si ya existía. */
  stored: PlayerCharacter | null;
}

/**
 * El borrador con la forma que ya usan el escenario y los paneles de solo lectura. Un cono que el catálogo
 * de su vía no tiene se ve como "sin datos": nunca se inventa su nombre.
 */
export function toEditorView({ draft, catalog, cones, stored }: ViewInput): PlayerCharacter {
  const { character } = catalog;
  const female = draft.variantId % 2 === 0;
  const cone = draft.lightCone;
  const known = cone ? cones.find((c) => c.id === cone.id) : undefined;
  const fallback: PlayerLightCone | null = cone && stored?.lightCone?.id === cone.id && !stored.lightCone.noData ? stored.lightCone : null;

  return {
    id: draft.characterId,
    variantId: draft.variantId,
    gender: female ? "female" : "male",
    source: stored?.source ?? "manual",
    createdAt: stored?.createdAt ?? null,
    updatedAt: stored?.updatedAt ?? null,
    noData: false,
    name: character.name,
    rarity: character.rarity,
    path: character.path,
    element: character.element,
    icon: (female && character.altIcon) || character.icon,
    portrait: (female && character.altPortrait) || character.portrait,
    level: draft.level,
    promotion: draft.promotion,
    eidolon: draft.eidolon,
    enhancedId: draft.enhancedId,
    traces: draft.traces,
    lightCone: cone
      ? {
          id: cone.id,
          noData: !known && !fallback,
          name: known?.name ?? fallback?.name ?? null,
          rarity: known?.rarity ?? fallback?.rarity ?? null,
          icon: known?.icon ?? fallback?.icon ?? null,
          level: cone.level,
          promotion: cone.promotion,
          superimposition: cone.superimposition,
        }
      : null,
    relics: draft.relics,
  };
}

export type SlotStatus = "bad" | "empty" | "edited";

/** Lo que cambió una ranura respecto de lo cargado o lo último guardado. Las reliquias no se editan todavía (T10b). */
function changed(slot: EditorSlotId, draft: CharacterDraft, base: CharacterDraft): boolean {
  const a = toPutBody(draft);
  const b = toPutBody(base);
  switch (slot) {
    case "level":
      return a.nivel !== b.nivel || a.ascension !== b.ascension || a.varianteId !== b.varianteId;
    case "cone":
      return JSON.stringify(a.conoDeLuz) !== JSON.stringify(b.conoDeLuz);
    case "traces":
      return JSON.stringify(a.trazas) !== JSON.stringify(b.trazas) || a.mejoradoId !== b.mejoradoId;
    case "eidolons":
      return a.eidolon !== b.eidolon;
    default:
      return false;
  }
}

/** La marca de una ranura: un problema manda; si no, vacía o editada. Sin marca, está como se cargó. */
export function slotStatus(slot: EditorSlotId, draft: CharacterDraft, base: CharacterDraft, issues: readonly EditorIssue[]): SlotStatus | null {
  if (issues.some((issue) => issue.slot === slot)) return "bad";
  if (slot === "cone" && !draft.lightCone) return "empty";
  if (slot !== "level" && slot !== "cone" && slot !== "traces" && slot !== "eidolons" && !draft.relics.some((r) => r.slot === slot)) return "empty";
  return changed(slot, draft, base) ? "edited" : null;
}
