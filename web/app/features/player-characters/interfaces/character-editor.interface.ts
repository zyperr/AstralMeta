import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { BuildProblem, RuleNode, TraceChange, TraceLevel } from "../utils/build-rules";
import type { CatalogEidolon, CatalogTrace, PlayerCharacter, PlayerRelic } from "./player-character.interface";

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
  /** El primer cono S de sus builds recomendadas, por posición; null si no tiene builds. */
  recommendedConeId: number | null;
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

/**
 * Lo que el editor está armando, aparte de las props: un `router.refresh()` no lo pisa. Es todo lo que
 * manda el PUT. Las reliquias van tal cual se guardaron: T10b las edita sobre este mismo campo.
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
  relics: PlayerRelic[];
}

export interface EditorState {
  draft: CharacterDraft;
  /** Trazas que se recortaron al bajar el nivel o la ascensión, para el aviso que dura mientras sea cierto (L11). */
  trimmed: TraceChange[];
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
  | { type: "cone-superimposition"; value: number };

export interface DraftContext {
  characterId: number;
  /** El árbol completo: las dos versiones. */
  nodes: readonly RuleNode[];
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
