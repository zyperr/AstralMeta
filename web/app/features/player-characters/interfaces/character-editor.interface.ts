import type { ElementId, PathId, RelicSlot } from "../../../core/utils/game.meta";
import type { BuildProblem, RuleNode, TraceChange, TraceLevel } from "../utils/build-rules";
import type { CatalogEidolon, CatalogTrace, PlayerCharacter } from "./player-character.interface";

/* ---------- Catálogo para el editor (GET /characters/:id y GET /light-cones?path=) ---------- */

/** Un nodo del árbol con su requisito por nivel, que el detalle de solo lectura no necesita. */
export interface EditorTrace extends CatalogTrace, RuleNode {
  levels: { level: number; promotion: number }[];
}

export interface EditorCharacter {
  id: number;
  name: string;
  path: PathId;
  /** La vía como la nombra la API (`Rogue`): con ella se pide el catálogo de conos. */
  apiPath: string;
  element: ElementId;
  rarity: number;
  icon: string | null;
  portrait: string | null;
  /** Arte de la versión femenina del Trazacaminos. */
  altIcon: string | null;
  altPortrait: string | null;
  isTrailblazer: boolean;
}

export interface EditorCatalog {
  character: EditorCharacter;
  /** Las dos versiones (base y mejorada) del árbol. */
  traces: EditorTrace[];
  eidolons: CatalogEidolon[];
  /** Los conos de sus builds recomendadas, de mejor a peor (S, A, B y por posición); vacío si no tiene builds. */
  recommendedCones: RecommendedCone[];
  /** Los sets y los stats principales recomendados (T10b). */
  recommendedRelics: RecommendedRelics;
}

/* ---------- Reliquias (GET /relics, /relics/sets y /relics/affixes; T10b) ---------- */

/** Una pieza del catálogo: de ella salen la ranura, la rareza, el tope de nivel y los grupos de afijos. */
export interface RelicPiece {
  id: number;
  setId: number;
  slot: RelicSlot;
  rarity: number;
  maxLevel: number;
  /** Grupo de `relic_main_affixes`; null si el juego no le da uno. */
  mainGroup: number | null;
  /** Grupo de `relic_sub_affixes`. */
  subGroup: number | null;
  name: string;
  icon: string | null;
}

export interface RelicSetInfo {
  id: number;
  name: string;
  icon: string | null;
  isPlanar: boolean;
}

/** Un afijo posible: principal = `base + step × nivel`. */
export interface RelicAffix {
  group: number;
  affixId: number;
  property: string;
  name: string;
  isPercent: boolean;
  base: number;
  step: number;
}

/** Substat = `base × cantidad + step × pasos`; cada mejora suma de 0 a `stepsPerUpgrade` pasos. */
export interface RelicSubAffix extends RelicAffix {
  stepsPerUpgrade: number;
}

/** El catálogo de reliquias compactado en el servidor: solo lo que usa el editor. */
export interface RelicCatalog {
  pieces: RelicPiece[];
  sets: RelicSetInfo[];
  mains: RelicAffix[];
  subs: RelicSubAffix[];
}

export type BuildPriority = "S" | "A" | "B";

/** Un cono recomendado: el que se usa al agregar es el mejor de los de su vía (`pickRecommendedCone`). */
export interface RecommendedCone {
  id: number;
  priority: BuildPriority;
  position: number;
}

/** El set elegido de la recomendación: el primero por prioridad (S, A, B) y después por posición. */
export interface RecommendedSet {
  setId: number;
  name: string;
  priority: BuildPriority;
}

export interface RecommendedRelics {
  /** Reliquias de caverna: van en cabeza, manos, torso y pies. */
  cavern: RecommendedSet | null;
  /** Ornamento planar: esfera y cuerda. */
  planar: RecommendedSet | null;
  /** Propiedades recomendadas por ranura (`CriticalChanceBase`), en orden de preferencia. */
  mainStats: Partial<Record<RelicSlot, string[]>>;
}

/** Un cono de la vía del personaje: lo justo para elegirlo. */
export interface EditorCone {
  id: number;
  name: string;
  rarity: number;
  icon: string | null;
}

/** Un personaje del catálogo en el selector de "Agregar". */
export interface PickerCharacter {
  id: number;
  name: string;
  rarity: number;
  element: ElementId;
  path: PathId;
  icon: string | null;
}

/* ---------- Borrador ---------- */

export interface DraftCone {
  id: number;
  level: number;
  promotion: number;
  superimposition: number;
}

/** Un substat del borrador: `count` incluye la aparición inicial (1 a 6) y `steps` son los pasos (la API los llama `mejoras`). */
export interface DraftSub {
  affixId: number;
  count: number;
  steps: number;
}

/** Una pieza del borrador: lo mismo que manda el PUT. El set y la rareza salen del `id`. */
export interface DraftRelic {
  slot: RelicSlot;
  id: number;
  level: number;
  /** `afijoId` del stat principal. */
  main: number;
  subs: DraftSub[];
}

/** Lo que se recortó al cambiar la rareza de una pieza, para avisarlo. */
export interface RelicTrim {
  rarity: number;
  level: { from: number; to: number } | null;
  subs: number;
  upgrades: number;
  /** El stat principal no existía en la rareza nueva y se cambió. */
  main: boolean;
}

/**
 * Lo que el editor está armando, aparte de las props: un `router.refresh()` no lo pisa. Es todo lo que
 * manda el PUT.
 */
export interface CharacterDraft {
  characterId: number;
  variantId: number;
  level: number;
  promotion: number;
  eidolon: number;
  enhancedId: number | null;
  traces: TraceLevel[];
  lightCone: DraftCone | null;
  relics: DraftRelic[];
}

export interface EditorState {
  draft: CharacterDraft;
  /** Trazas que se recortaron al bajar el nivel o la ascensión, para el aviso que dura mientras sea cierto (L11). */
  trimmed: TraceChange[];
  /** Lo que se recortó al cambiar la rareza de cada pieza; dura hasta que esa pieza cambie de set o de rareza. */
  relicTrims?: Partial<Record<RelicSlot, RelicTrim>>;
}

export type DraftAction =
  | { type: "level"; level: number }
  | { type: "promotion"; promotion: number }
  | { type: "eidolon"; rank: number }
  | { type: "variant"; variantId: number }
  | { type: "enhanced"; value: boolean }
  | { type: "trace-toggle"; pointId: number }
  | { type: "trace-level"; pointId: number; level: number }
  | { type: "traces-max" }
  | { type: "cone-set"; coneId: number }
  | { type: "cone-remove" }
  | { type: "cone-level"; level: number }
  | { type: "cone-promotion"; promotion: number }
  | { type: "cone-superimposition"; value: number }
  | { type: "relic-set"; slot: RelicSlot; setId: number }
  | { type: "relic-rarity"; slot: RelicSlot; rarity: number }
  | { type: "relic-level"; slot: RelicSlot; level: number }
  | { type: "relic-main"; slot: RelicSlot; affixId: number }
  | { type: "relic-sub"; slot: RelicSlot; index: number; affixId: number }
  | { type: "relic-sub-remove"; slot: RelicSlot; index: number }
  | { type: "relic-sub-step"; slot: RelicSlot; index: number; delta: 1 | -1 }
  | { type: "relic-sub-jump"; slot: RelicSlot; index: number; delta: 1 | -1 }
  | { type: "relic-sub-upgrades"; slot: RelicSlot; index: number; upgrades: number }
  | { type: "relic-remove"; slot: RelicSlot }
  | { type: "relic-copy"; slot: RelicSlot; relic: DraftRelic }
  | { type: "relic-recommended"; slot: RelicSlot };

export interface DraftContext {
  characterId: number;
  /** El árbol completo: las dos versiones. */
  nodes: readonly RuleNode[];
  /** El catálogo de reliquias; sin él, las acciones de reliquias no hacen nada. */
  relicCatalog?: RelicCatalog;
  /** La recomendación, para "Restaurar recomendada" y el stat principal de una pieza nueva. */
  recommended?: RecommendedRelics;
}

/** Cuerpo del `PUT /player-characters/:characterId`. Nunca lleva valores calculados. */
export interface PutBody {
  nivel: number;
  ascension: number;
  eidolon: number;
  mejoradoId: number | null;
  varianteId: number;
  trazas: { pointId: number; nivel: number }[];
  conoDeLuz: { id: number; nivel: number; ascension: number; superposicion: number } | null;
  reliquias: {
    ranura: string;
    id: number;
    nivel: number;
    principal: number;
    substats: { afijoId: number; cantidad: number; mejoras: number }[];
  }[];
  /**
   * El `actualizadoEn` que se leyó al abrir el editor, o null si no estaba guardado. Si el guardado cambió
   * (otra pestaña, una sincronización), el servidor responde 409 `personaje_cambiado` y no escribe nada.
   */
  versionEsperada?: string | null;
}

/** Lo que muestra el editor del personaje guardado, si ya lo había. */
export type StoredCharacter = PlayerCharacter | null;

export type { BuildProblem };
