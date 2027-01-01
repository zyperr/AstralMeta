import { RELIC_SLOT_LABEL } from "../../../core/utils/game.meta";
import type {
  CharacterDraft,
  DraftAction,
  DraftCone,
  DraftContext,
  EditorState,
  PutBody,
} from "../interfaces/character-editor.interface";
import type { PlayerCharacter } from "../interfaces/player-character.interface";
import {
  activationPlan,
  dependentsOf,
  equivalentNodeId,
  MAX_LEVEL,
  maxTraces,
  reachableLevel,
  settlePromotion,
  type BuildProblem,
  type RuleNode,
  type TraceChange,
  trimTraces,
  versionNodes,
  isInitialNode,
  MAX_PROMOTION,
  promotionChoices,
} from "./build-rules";

/**
 * Estado del editor: funciones puras, sin React, que T10b extiende con las reliquias sobre el mismo
 * `CharacterDraft` (hoy `relics` viaja tal cual se guardó).
 */

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const NEW_CONE = { level: MAX_LEVEL, promotion: MAX_PROMOTION, superimposition: 1 } as const;

const byPointId = <T extends { pointId: number }>(a: T, b: T) => a.pointId - b.pointId;

/** El borrador de un personaje ya guardado: lo mismo que devuelve la API, listo para reenviarse. */
export function toDraft(character: PlayerCharacter): CharacterDraft {
  const cone = character.lightCone;
  return {
    characterId: character.id,
    variantId: character.variantId,
    level: character.level,
    promotion: character.promotion,
    eidolon: character.eidolon,
    enhancedId: character.enhancedId,
    traces: character.traces.filter((t) => t.level > 0).sort(byPointId),
    lightCone: cone
      ? { id: cone.id, level: cone.level, promotion: cone.promotion, superimposition: cone.superimposition }
      : null,
    relics: character.relics,
  };
}

interface InitialOptions extends DraftContext {
  variantId: number;
  /** La versión mejorada, prendida al agregar si el personaje la tiene. */
  enhanced: boolean;
  /** El cono recomendado; null si no hay build o su cono no está en el catálogo. */
  coneId: number | null;
}

/** Un personaje nuevo (R37, R40): nivel 80, ascensión 6, Eidolón 0, trazas al máximo y lo recomendado. */
export function initialDraft({ characterId, nodes, variantId, enhanced, coneId }: InitialOptions): CharacterDraft {
  const version = versionNodes(nodes, characterId, enhanced);
  const useEnhanced = enhanced && version.length > 0;
  return {
    characterId,
    variantId,
    level: MAX_LEVEL,
    promotion: MAX_PROMOTION,
    eidolon: 0,
    enhancedId: useEnhanced ? 1 : null,
    traces: maxTraces(useEnhanced ? version : versionNodes(nodes, characterId, false), MAX_LEVEL, MAX_PROMOTION),
    lightCone: coneId === null ? null : { id: coneId, ...NEW_CONE },
    relics: [],
  };
}

/** Al agregar un Trazacaminos toma el sexo de otro ya guardado; si no hay, el masculino (id impar). */
export function draftDefaultVariant(characterId: number, saved: readonly PlayerCharacter[]): number {
  const trailblazers = saved.filter((c) => c.name?.startsWith("Trazacaminos"));
  return trailblazers.some((c) => c.variantId % 2 === 0) ? characterId + 1 : characterId;
}

const currentNodes = (ctx: DraftContext, draft: CharacterDraft): RuleNode[] =>
  versionNodes(ctx.nodes, ctx.characterId, draft.enhancedId !== null);

const mergeChanged = (before: TraceChange[], added: TraceChange[]): TraceChange[] => {
  const merged = new Map(before.map((c) => [c.pointId, c.was]));
  for (const { pointId, was } of added) merged.set(pointId, Math.max(was, merged.get(pointId) ?? 0));
  return [...merged].map(([pointId, was]) => ({ pointId, was }));
};

/** Aplica nivel y ascensión nuevos y recorta lo que las trazas ya no alcanzan. */
function withLevel(state: EditorState, ctx: DraftContext, level: number, promotion: number): EditorState {
  const { traces, changed } = trimTraces(currentNodes(ctx, state.draft), state.draft.traces, level, promotion);
  return {
    draft: { ...state.draft, level, promotion, traces },
    trimmed: mergeChanged(state.trimmed, changed),
  };
}

function changeCone(state: EditorState, change: (cone: DraftCone) => DraftCone): EditorState {
  const cone = state.draft.lightCone;
  return cone ? { ...state, draft: { ...state.draft, lightCone: change(cone) } } : state;
}

export function reduceDraft(state: EditorState, action: DraftAction, ctx: DraftContext): EditorState {
  const { draft } = state;
  switch (action.type) {
    case "level": {
      if (!Number.isFinite(action.level)) return state;
      const level = clamp(Math.round(action.level), 1, MAX_LEVEL);
      if (level === draft.level) return state;
      return withLevel(state, ctx, level, settlePromotion(level, draft.promotion));
    }
    case "promotion": {
      if (!promotionChoices(draft.level).includes(action.promotion) || action.promotion === draft.promotion) return state;
      return withLevel(state, ctx, draft.level, action.promotion);
    }
    case "eidolon": {
      if (!Number.isInteger(action.rank) || action.rank < 1 || action.rank > 6) return state;
      return { ...state, draft: { ...draft, eidolon: draft.eidolon === action.rank ? action.rank - 1 : action.rank } };
    }
    case "variant": {
      const ok = action.variantId === ctx.characterId || action.variantId === ctx.characterId + 1;
      return ok && action.variantId !== draft.variantId ? { ...state, draft: { ...draft, variantId: action.variantId } } : state;
    }
    case "enhanced": {
      const target = versionNodes(ctx.nodes, ctx.characterId, action.value);
      if (target.length === 0 || (action.value ? 1 : null) === draft.enhancedId) return state;
      const known = new Map(target.map((n) => [n.id, n]));
      const mapped = draft.traces.flatMap((t) => {
        const node = known.get(equivalentNodeId(t.pointId, action.value));
        return node ? [{ pointId: node.id, level: Math.min(t.level, node.maxLevel) }] : [];
      });
      const { traces, changed } = trimTraces(target, mapped, draft.level, draft.promotion);
      return { draft: { ...draft, enhancedId: action.value ? 1 : null, traces }, trimmed: changed };
    }
    case "trace-toggle": {
      const nodes = currentNodes(ctx, draft);
      const node = nodes.find((n) => n.id === action.pointId);
      if (!node) return state;
      if (draft.traces.some((t) => t.pointId === node.id)) {
        if (isInitialNode(node)) return state;
        const gone = new Set(dependentsOf(nodes, node.id));
        return { ...state, draft: { ...draft, traces: draft.traces.filter((t) => !gone.has(t.pointId)) } };
      }
      const plan = activationPlan(nodes, draft.traces, node.id, draft.level, draft.promotion);
      if (!plan.ok) return state;
      const traces = [...draft.traces, ...plan.ids.map((pointId) => ({ pointId, level: 1 }))].sort(byPointId);
      return { ...state, draft: { ...draft, traces } };
    }
    case "trace-level": {
      const node = currentNodes(ctx, draft).find((n) => n.id === action.pointId);
      const current = draft.traces.find((t) => t.pointId === action.pointId);
      if (!node || !current || !Number.isFinite(action.level)) return state;
      const reached = reachableLevel(node, draft.level, draft.promotion);
      if (reached < 1) return state;
      const level = clamp(Math.round(action.level), 1, reached);
      if (level === current.level) return state;
      return { ...state, draft: { ...draft, traces: draft.traces.map((t) => (t.pointId === node.id ? { ...t, level } : t)) } };
    }
    case "traces-max":
      return { draft: { ...draft, traces: maxTraces(currentNodes(ctx, draft), draft.level, draft.promotion) }, trimmed: [] };
    case "cone-set": {
      if (!Number.isInteger(action.coneId) || action.coneId < 1) return state;
      const cone = draft.lightCone;
      return { ...state, draft: { ...draft, lightCone: cone ? { ...cone, id: action.coneId } : { id: action.coneId, ...NEW_CONE } } };
    }
    case "cone-remove":
      return draft.lightCone ? { ...state, draft: { ...draft, lightCone: null } } : state;
    case "cone-level": {
      if (!Number.isFinite(action.level)) return state;
      const level = clamp(Math.round(action.level), 1, MAX_LEVEL);
      return changeCone(state, (cone) => ({ ...cone, level, promotion: settlePromotion(level, cone.promotion) }));
    }
    case "cone-promotion":
      return changeCone(state, (cone) => (promotionChoices(cone.level).includes(action.promotion) ? { ...cone, promotion: action.promotion } : cone));
    case "cone-superimposition":
      return changeCone(state, (cone) =>
        Number.isInteger(action.value) && action.value >= 1 && action.value <= 5 ? { ...cone, superimposition: action.value } : cone,
      );
  }
}

/**
 * Las trazas recortadas que siguen por debajo de como estaban (L11). Un toque de más no borra el aviso, ni
 * volver a subir el nivel: eso no las reactiva, y sin el aviso se guardarían apagadas sin que se note.
 */
export function pendingTrim(state: EditorState, nodes: readonly RuleNode[]): TraceChange[] {
  const levels = new Map(state.draft.traces.map((t) => [t.pointId, t.level]));
  const known = new Set(nodes.map((n) => n.id));
  return state.trimmed.filter(({ pointId, was }) => known.has(pointId) && (levels.get(pointId) ?? 0) < was);
}

/** El cuerpo del PUT: lo mismo que cargó la API, sin valores calculados. */
export function toPutBody(draft: CharacterDraft): PutBody {
  return {
    nivel: draft.level,
    ascension: draft.promotion,
    eidolon: draft.eidolon,
    mejoradoId: draft.enhancedId,
    varianteId: draft.variantId,
    trazas: draft.traces.filter((t) => t.level > 0).map((t) => ({ pointId: t.pointId, nivel: t.level })).sort(byPointId),
    conoDeLuz: draft.lightCone
      ? {
          id: draft.lightCone.id,
          nivel: draft.lightCone.level,
          ascension: draft.lightCone.promotion,
          superposicion: draft.lightCone.superimposition,
        }
      : null,
    reliquias: draft.relics.map((relic) => ({
      ranura: relic.slot,
      id: relic.id,
      nivel: relic.level,
      principal: relic.main.affixId,
      substats: relic.subs.map((sub) => ({ afijoId: sub.affixId, cantidad: sub.count, mejoras: sub.upgrades })),
    })),
  };
}

/** ¿Hay algo distinto de lo último guardado (o de lo recién cargado)? */
export const isDraftDirty = (draft: CharacterDraft, saved: CharacterDraft): boolean =>
  JSON.stringify(toPutBody(draft)) !== JSON.stringify(toPutBody(saved));

/**
 * Lo guardado que no se puede reenviar fielmente: una pieza, o un stat de una pieza, que el catálogo
 * todavía no tiene. El PUT reemplaza todo, así que mandarla sin datos la perdería o el servidor la
 * rechazaría: se avisa y se bloquea el guardado (nunca se descarta en silencio).
 */
export function draftBlockers(draft: CharacterDraft): BuildProblem[] {
  return draft.relics.flatMap((relic) => {
    const where = `${RELIC_SLOT_LABEL[relic.slot]} (${relic.slot})`;
    const campo = `reliquias.${relic.slot}`;
    if (relic.noData) {
      return [{ campo: `${campo}.id`, mensaje: `La pieza de ${where} (id ${relic.id}) todavía no está en el catálogo de AstralMeta.` }];
    }
    const found: BuildProblem[] = [];
    if (relic.main.noData) {
      found.push({ campo: `${campo}.principal`, mensaje: `El stat principal de ${where} (afijo ${relic.main.affixId}) todavía no está en el catálogo.` });
    }
    for (const sub of relic.subs) {
      if (sub.noData) {
        found.push({ campo: `${campo}.substats.${sub.affixId}`, mensaje: `Un substat de ${where} (afijo ${sub.affixId}) todavía no está en el catálogo.` });
      }
    }
    return found;
  });
}
