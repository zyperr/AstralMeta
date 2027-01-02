import type { RelicSlot } from "../../../core/utils/game.meta";
import type {
  CharacterDraft,
  DraftAction,
  DraftCone,
  DraftContext,
  DraftRelic,
  EditorState,
  PutBody,
  RelicCatalog,
  RelicTrim,
} from "../interfaces/character-editor.interface";
import type { PlayerCharacter, PlayerRelic } from "../interfaces/player-character.interface";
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
import {
  changeRelicRarity,
  changeRelicSet,
  copyRelic,
  MAX_SUBSTATS,
  mainOptions,
  newRelic,
  pieceOf,
  RELIC_SLOTS,
  recommendedRelic,
  setOf,
  isPlanarSlot,
  jumpSub,
  stepSub,
  subRoom,
  stripBase,
  subOptions,
  unknownPieceProblem,
  withUpgrades,
} from "./relic-rules";

/** Estado del editor: funciones puras, sin React. Las reliquias (T10b) van sobre el mismo `CharacterDraft`. */

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const NEW_CONE = { level: MAX_LEVEL, promotion: MAX_PROMOTION, superimposition: 1 } as const;

const byPointId = <T extends { pointId: number }>(a: T, b: T) => a.pointId - b.pointId;

/** Una pieza guardada (la de este personaje o la de otro, para copiarla) como va en el borrador. */
export const toDraftRelic = (relic: PlayerRelic): DraftRelic => ({
  slot: relic.slot,
  id: relic.id,
  level: relic.level,
  main: relic.main.affixId,
  subs: relic.subs.map((sub) => ({ affixId: sub.affixId, count: sub.count, steps: sub.upgrades })),
});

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
    relics: character.relics.map(toDraftRelic),
  };
}

interface InitialOptions extends DraftContext {
  variantId: number;
  /** La versión mejorada, prendida al agregar si el personaje la tiene. */
  enhanced: boolean;
  /** El cono recomendado; null si no hay build o su cono no está en el catálogo. */
  coneId: number | null;
  /** Las piezas recomendadas (`recommendedRelics`): sin substats, que dependen de cada jugador. */
  relics?: DraftRelic[];
}

/** Un personaje nuevo (R37, R40): nivel 80, ascensión 6, Eidolón 0, trazas al máximo y lo recomendado. */
export function initialDraft({ characterId, nodes, variantId, enhanced, coneId, relics = [] }: InitialOptions): CharacterDraft {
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
    relics,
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

const bySlot = (a: DraftRelic, b: DraftRelic) => RELIC_SLOTS.indexOf(a.slot) - RELIC_SLOTS.indexOf(b.slot);

/**
 * Pone (o quita, con null) la pieza de una ranura. `trim` reemplaza el aviso de rareza de esa ranura:
 * `undefined` lo conserva, `null` lo borra.
 */
function putRelic(state: EditorState, slot: RelicSlot, relic: DraftRelic | null, trim?: RelicTrim | null): EditorState {
  const current = state.draft.relics.find((r) => r.slot === slot);
  if (relic === current || (!relic && !current)) return state;
  const relics = state.draft.relics.filter((r) => r.slot !== slot);
  if (relic) relics.push(relic);
  let relicTrims = state.relicTrims;
  if (trim !== undefined) {
    const rest = { ...state.relicTrims };
    delete rest[slot];
    relicTrims = trim ? { ...rest, [slot]: trim } : rest;
  }
  return { ...state, draft: { ...state.draft, relics: relics.sort(bySlot) }, relicTrims };
}

type RelicAction = Extract<DraftAction, { slot: RelicSlot }>;
type DraftSubOf = DraftRelic["subs"][number];

/** Acciones de reliquias: sin pieza en la ranura (cuando hace falta) o con un dato imposible, no hacen nada. */
function reduceRelic(state: EditorState, action: RelicAction, catalog: RelicCatalog, ctx: DraftContext): EditorState {
  const { slot } = action;
  if (!RELIC_SLOTS.includes(slot)) return state;
  const relic = state.draft.relics.find((r) => r.slot === slot);
  const piece = relic ? pieceOf(catalog, relic.id) : undefined;
  const changeSub = (index: number, change: (sub: DraftSubOf) => DraftSubOf | null): EditorState => {
    const sub = relic?.subs[index];
    if (!relic || !sub) return state;
    const next = change(sub);
    if (next === sub) return state;
    const subs = next ? relic.subs.map((s, i) => (i === index ? next : s)) : relic.subs.filter((_, i) => i !== index);
    return putRelic(state, slot, { ...relic, subs });
  };

  switch (action.type) {
    case "relic-set": {
      const set = setOf(catalog, action.setId);
      if (!set || set.isPlanar !== isPlanarSlot(slot)) return state;
      const next = relic ? changeRelicSet(catalog, relic, action.setId, ctx.recommended) : newRelic(catalog, slot, action.setId, ctx.recommended);
      return next && next !== relic ? putRelic(state, slot, next, null) : state;
    }
    case "relic-rarity": {
      if (!relic) return state;
      const { relic: next, trim } = changeRelicRarity(catalog, relic, action.rarity);
      return next === relic ? state : putRelic(state, slot, next, trim);
    }
    case "relic-level": {
      if (!relic || !piece || !Number.isFinite(action.level)) return state;
      const level = clamp(Math.round(action.level), 0, piece.maxLevel);
      return level === relic.level ? state : putRelic(state, slot, { ...relic, level });
    }
    case "relic-main": {
      if (!relic || !piece || relic.main === action.affixId) return state;
      return mainOptions(catalog, piece).some((m) => m.affixId === action.affixId) ? putRelic(state, slot, { ...relic, main: action.affixId }) : state;
    }
    case "relic-sub": {
      if (!relic || !piece || !Number.isInteger(action.index) || action.index < 0) return state;
      const affix = subOptions(catalog, piece).find((a) => a.affixId === action.affixId);
      const main = mainOptions(catalog, piece).find((m) => m.affixId === relic.main);
      const taken = relic.subs.some((s, i) => i !== action.index && s.affixId === action.affixId);
      if (!affix || taken || (main && stripBase(main.property) === affix.property)) return state;
      if (action.index < relic.subs.length) {
        return changeSub(action.index, (sub) =>
          sub.affixId === affix.affixId ? sub : { affixId: affix.affixId, count: sub.count, steps: Math.min(sub.steps, affix.stepsPerUpgrade * sub.count) },
        );
      }
      if (relic.subs.length >= MAX_SUBSTATS) return state;
      return putRelic(state, slot, { ...relic, subs: [...relic.subs, { affixId: affix.affixId, count: 1, steps: 0 }] });
    }
    case "relic-sub-remove":
      return changeSub(action.index, () => null);
    case "relic-sub-step":
    case "relic-sub-jump":
    case "relic-sub-upgrades": {
      const affix = relic && piece ? subOptions(catalog, piece).find((a) => a.affixId === relic.subs[action.index]?.affixId) : undefined;
      if (!relic || !piece || !affix) return state;
      // El tope de la pieza entera, no solo el de este substat (L50).
      const room = subRoom(piece.rarity, relic.level, relic.subs, action.index);
      return changeSub(action.index, (sub) => {
        const next =
          action.type === "relic-sub-step"
            ? stepSub(sub, affix, action.delta, room)
            : action.type === "relic-sub-jump"
              ? jumpSub(sub, affix, action.delta, room)
              : withUpgrades(sub, affix, action.upgrades, room);
        return next.count === sub.count && next.steps === sub.steps ? sub : next;
      });
    }
    case "relic-remove":
      return putRelic(state, slot, null, null);
    case "relic-copy": {
      const copy = copyRelic(catalog, slot, action.relic);
      return copy ? putRelic(state, slot, copy, null) : state;
    }
    case "relic-recommended": {
      const next = recommendedRelic(catalog, slot, ctx.recommended);
      return next ? putRelic(state, slot, next, null) : state;
    }
  }
}

export function reduceDraft(state: EditorState, action: DraftAction, ctx: DraftContext): EditorState {
  const { draft } = state;
  if ("slot" in action) return ctx.relicCatalog ? reduceRelic(state, action, ctx.relicCatalog, ctx) : state;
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
      principal: relic.main,
      substats: relic.subs.map((sub) => ({ afijoId: sub.affixId, cantidad: sub.count, mejoras: sub.steps })),
    })),
  };
}

/** ¿Hay algo distinto de lo último guardado (o de lo recién cargado)? */
export const isDraftDirty = (draft: CharacterDraft, saved: CharacterDraft): boolean =>
  JSON.stringify(toPutBody(draft)) !== JSON.stringify(toPutBody(saved));

/**
 * Lo guardado que no se puede reenviar fielmente: una pieza que el catálogo todavía no tiene. El PUT
 * reemplaza todo, así que mandarla la haría rechazar: se avisa y se bloquea el guardado hasta cambiarla o
 * quitarla (nunca se descarta en silencio). Sus stats los revisan las reglas (`checkRelics`).
 */
export function draftBlockers(draft: CharacterDraft, catalog: RelicCatalog): BuildProblem[] {
  return draft.relics.flatMap((relic) => (pieceOf(catalog, relic.id) ? [] : [unknownPieceProblem(relic.slot, relic.id)]));
}

/** Qué hizo (o haría) copiar el set de otro personaje, ranura por ranura (S5). */
export interface RelicSetCopyPlan {
  /** Piezas que se copian (distintas de lo que ya hay). */
  copied: RelicSlot[];
  /** De esas, las que pisan una pieza ya puesta: se avisan antes. */
  replaced: RelicSlot[];
  /** De esas, las que llenan una ranura vacía. */
  added: RelicSlot[];
  /** Ranuras del otro que no se pueden usar (pieza fuera del catálogo). */
  unusable: RelicSlot[];
  /** Ranuras que quedan como estaban. */
  kept: RelicSlot[];
}

const sameRelicPiece = (a: DraftRelic | undefined, b: DraftRelic) => a !== undefined && JSON.stringify(a) === JSON.stringify(b);

/**
 * Copia al borrador todas las piezas de otro personaje (S5), reutilizando `copyRelic` por ranura: copias
 * independientes y solo si la pieza está en el catálogo. Las ranuras que el otro no tiene quedan como estaban.
 * Es un solo cambio del borrador; nada se guarda hasta "Guardar". Sin nada que copiar devuelve el mismo estado.
 */
export function copyRelicSet(state: EditorState, source: readonly DraftRelic[], catalog: RelicCatalog): { state: EditorState; plan: RelicSetCopyPlan } {
  const plan: RelicSetCopyPlan = { copied: [], replaced: [], added: [], unusable: [], kept: [] };
  let next = state;
  for (const slot of RELIC_SLOTS) {
    const from = source.find((r) => r.slot === slot);
    const current = state.draft.relics.find((r) => r.slot === slot);
    const copy = from ? copyRelic(catalog, slot, from) : null;
    if (from && !copy) plan.unusable.push(slot);
    if (!copy || sameRelicPiece(current, copy)) {
      plan.kept.push(slot);
      continue;
    }
    plan.copied.push(slot);
    (current ? plan.replaced : plan.added).push(slot);
    next = putRelic(next, slot, copy, null);
  }
  return { state: next, plan };
}
