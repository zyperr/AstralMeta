import { RELIC_SLOT_LABEL, type RelicSlot } from "../../../core/utils/game.meta";
import type { CharacterDraft, EditorCatalog, EditorCone, RecommendedCone, RecommendedRelics, RelicCatalog } from "../interfaces/character-editor.interface";
import type { PlayerCharacter, PlayerLightCone } from "../interfaces/player-character.interface";
import { toPutBody } from "./character-draft";
import type { EditorIssue } from "./editor-issues";
import { isPlanarSlot, RELIC_SLOTS, toRelicView } from "./relic-rules";
import type { EditorSlotId } from "./slots";

interface ViewInput {
  draft: CharacterDraft;
  catalog: EditorCatalog;
  /** Los conos de la vía del personaje. */
  cones: readonly EditorCone[];
  /** El catálogo de reliquias: nombres, sets y valores de las piezas. */
  relicCatalog: RelicCatalog;
  /** El personaje como estaba guardado, si ya existía. */
  stored: PlayerCharacter | null;
}

/**
 * El borrador con la forma que ya usan el escenario y los paneles de solo lectura. Un cono que el catálogo
 * de su vía no tiene se ve como "sin datos": nunca se inventa su nombre.
 */
export function toEditorView({ draft, catalog, cones, relicCatalog, stored }: ViewInput): PlayerCharacter {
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
    relics: draft.relics.map((relic) => toRelicView(relicCatalog, relic, stored?.relics.find((r) => r.slot === relic.slot))),
  };
}

export type SlotStatus = "bad" | "empty" | "edited";

/** Lo que cambió una ranura respecto de lo cargado o lo último guardado. */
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
      return JSON.stringify(a.reliquias.find((r) => r.ranura === slot)) !== JSON.stringify(b.reliquias.find((r) => r.ranura === slot));
  }
}

/** La marca de una ranura: un problema manda; si no, vacía o editada. Sin marca, está como se cargó. */
export function slotStatus(slot: EditorSlotId, draft: CharacterDraft, base: CharacterDraft, issues: readonly EditorIssue[]): SlotStatus | null {
  if (issues.some((issue) => issue.slot === slot)) return "bad";
  if (slot === "cone" && !draft.lightCone) return "empty";
  if (slot !== "level" && slot !== "cone" && slot !== "traces" && slot !== "eidolons" && !draft.relics.some((r) => r.slot === slot)) return "empty";
  return changed(slot, draft, base) ? "edited" : null;
}

export interface EditorHeading {
  /** Todavía no está guardado: ni al abrir ni después de un guardado. */
  isNew: boolean;
  eyebrow: string;
  /** Sin guardar y sin nada recomendado (ni cono de su vía ni reliquias): arranca vacío y se avisa (R37). */
  startedEmpty: boolean;
  intro: string;
}

/** Con qué arrancó un personaje nuevo: el cono recomendado de su vía y cuántas piezas recomendadas. */
export interface EditorStart {
  coneId: number | null;
  relics: number;
}

/**
 * El encabezado sigue a lo guardado, no a cómo se abrió: tras agregar uno nuevo pasa a "Editar" y deja de
 * hablar de la build recomendada (JD-A-002). `start.coneId` es el recomendado ya filtrado por su vía (JD-A-003).
 */
export function editorHeading(saved: PlayerCharacter | null, start: EditorStart): EditorHeading {
  const isNew = saved === null;
  return {
    isNew,
    eyebrow: isNew ? "Agregar personaje" : "Editar personaje",
    startedEmpty: isNew && start.coneId === null && start.relics === 0,
    intro: isNew
      ? "Tocá una ranura para corregirla. Empezás con el personaje al máximo; los substats de las reliquias quedan vacíos para que cargues los tuyos."
      : "Tocá una ranura para corregirla. Ves lo que tenés guardado.",
  };
}

const listOf = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;

/**
 * El cono recomendado que se usa al agregar (L50): el mejor (S, A, B y por posición) entre los que están en el
 * catálogo de su vía. Uno de otra vía o que el catálogo no tiene no cuenta; si no queda ninguno, arranca sin cono.
 */
export function pickRecommendedCone(recommended: readonly RecommendedCone[], cones: readonly EditorCone[]): RecommendedCone | null {
  const known = new Set(cones.map((c) => c.id));
  return recommended.find((r) => known.has(r.id)) ?? null;
}

interface NoteInput {
  /** El cono recomendado con el que arrancó y su prioridad; null si arrancó sin cono. */
  cone: { name: string; priority: string } | null;
  recommended: RecommendedRelics;
  /** Las ranuras que arrancaron con su pieza recomendada. */
  filled: readonly RelicSlot[];
}

/**
 * Qué build recomendada se usó al agregar (L37, L48): el cono, los sets y qué opción se tomó cuando hay
 * varias (S, A o B). Las ranuras de un set recomendado que quedaron vacías se nombran. Sin nada, null.
 */
export function recommendationNote({ cone, recommended, filled }: NoteInput): string | null {
  const { cavern, planar } = recommended;
  if (!cavern && !planar) {
    return cone
      ? `Empezás con el cono recomendado, ${cone.name} (prioridad ${cone.priority}). Este personaje todavía no tiene sets recomendados en AstralMeta, así que empieza sin reliquias.`
      : null;
  }
  const parts = [
    cone && `el cono ${cone.name} (prioridad ${cone.priority})`,
    cavern && `el set ${cavern.name} (prioridad ${cavern.priority})`,
    planar && `el ornamento ${planar.name} (prioridad ${planar.priority})`,
  ].filter((part): part is string => Boolean(part));
  const empty = RELIC_SLOTS.filter((slot) => (isPlanarSlot(slot) ? planar : cavern) && !filled.includes(slot)).map((slot) => RELIC_SLOT_LABEL[slot]);
  return [
    `Empezás con la build recomendada de AstralMeta: ${listOf(parts)}.`,
    "Si hay varias opciones, tomamos la de mayor prioridad y la primera de su lista.",
    empty.length > 0 ? `${listOf(empty)} ${empty.length === 1 ? "queda vacía: no tiene" : "quedan vacías: no tienen"} stat principal recomendado.` : null,
    "Los substats quedan vacíos: cargá los tuyos.",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Lo que el guardado espera encontrar (JD-B-001): null si todavía no estaba guardado, o el `actualizadoEn` que
 * se leyó. Sin esa fecha no se compara (el servidor guarda como antes).
 */
export function expectedVersion(saved: PlayerCharacter | null): { versionEsperada?: string | null } {
  if (saved === null) return { versionEsperada: null };
  return saved.updatedAt ? { versionEsperada: saved.updatedAt } : {};
}
