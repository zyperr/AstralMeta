/**
 * Reglas de "Diseño T9" para que el editor no ofrezca nada imposible. Espejo de
 * backend/src/playerCharacters/validar-build.ts: el servidor sigue decidiendo, y los casos de
 * backend/test/fixtures/build-rules.cases.json corren en los dos lados para que no se separen.
 */

export interface RuleLevel {
  /** Nivel del personaje que pide; 0 si no pide nada. */
  level: number;
  /** Ascensión que pide; 0 si no pide nada. */
  promotion: number;
}

/** Un nodo del árbol de trazas con lo que hace falta para validarlo. */
export interface RuleNode {
  id: number;
  maxLevel: number;
  preIds: number[];
  /** `levels[n - 1]` es el requisito del nivel n. */
  levels: RuleLevel[];
}

export interface TraceLevel {
  pointId: number;
  level: number;
}

/** Un problema, con el campo que usa el servidor (`trazas.1102202`, `conoDeLuz.id`…). */
export interface BuildProblem {
  campo: string;
  mensaje: string;
}

export const MAX_LEVEL = 80;
export const MAX_PROMOTION = 6;

const isInt = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/** Rango de niveles de cada ascensión: A0 1-20, A1 20-30 … A6 70-80. Vale también para el cono. */
export const ascensionRange = (promotion: number): [number, number] => [
  promotion === 0 ? 1 : 10 * (promotion + 1),
  10 * promotion + 20,
];

/** La menor ascensión que admite ese nivel. */
export const minPromotion = (level: number): number => (level <= 20 ? 0 : Math.ceil((level - 20) / 10));

/** Ascensiones posibles de un nivel: dos en los niveles 20 a 70 (sin ascender o ascendido), una en el resto. */
export function promotionChoices(level: number): number[] {
  const min = minPromotion(level);
  const shared = level >= 20 && level <= 70 && level % 10 === 0;
  return shared ? [min, min + 1] : [min];
}

/** La ascensión que queda al cambiar de nivel: la actual si el nivel la admite, si no la más cercana. */
export function settlePromotion(level: number, promotion: number): number {
  const choices = promotionChoices(level);
  if (choices.includes(promotion)) return promotion;
  return promotion < choices[0] ? choices[0] : choices[choices.length - 1];
}

/** Los nodos de la versión base llevan `<id>` + 3 dígitos; los mejorados, `1<id>` + 3 dígitos. */
export function isEnhancedNode(characterId: number, nodeId: number): boolean {
  const id = String(characterId);
  const node = String(nodeId);
  return node.length === id.length + 4 && node.startsWith(`1${id}`);
}

/** Los nodos de una versión del personaje. */
export const versionNodes = <T extends { id: number }>(nodes: readonly T[], characterId: number, enhanced: boolean): T[] =>
  nodes.filter((node) => isEnhancedNode(characterId, node.id) === enhanced);

/** El mismo nodo en la otra versión: el prefijo `1` marca la mejorada. */
export const equivalentNodeId = (nodeId: number, toEnhanced: boolean): number =>
  toEnhanced ? Number(`1${nodeId}`) : Number(String(nodeId).slice(1));

/** El último nivel de la traza cuyos requisitos se cumplen con ese nivel y esa ascensión; 0 si ni el primero. */
export function reachableLevel(node: RuleNode, level: number, promotion: number): number {
  let reached = 0;
  for (let n = 1; n <= node.maxLevel; n += 1) {
    const need = node.levels[n - 1];
    if (need && (need.level > level || need.promotion > promotion)) break;
    reached = n;
  }
  return reached;
}

/** Las trazas iniciales no piden nada ni tienen previas: si no llegan, quedan en nivel 1 (como las manda Enka). */
export const isInitialNode = (node: RuleNode): boolean =>
  node.preIds.length === 0 && !node.levels[0]?.level && !node.levels[0]?.promotion;

const byPointId = (a: TraceLevel, b: TraceLevel) => a.pointId - b.pointId;

/** Las trazas pedidas más las iniciales que falten, en nivel 1 y por id. `nodes` son los de una versión. */
export function withInitialTraces(nodes: readonly RuleNode[], traces: readonly TraceLevel[]): TraceLevel[] {
  const have = new Set(traces.map((t) => t.pointId));
  const initial = nodes.filter((n) => isInitialNode(n) && !have.has(n.id)).map((n) => ({ pointId: n.id, level: 1 }));
  return [...traces, ...initial].sort(byPointId);
}

/** Todas las trazas de la versión, al máximo que alcanzan el nivel y la ascensión y con sus previas activas. */
export function maxTraces(nodes: readonly RuleNode[], level: number, promotion: number): TraceLevel[] {
  const kept = new Map<number, number>();
  let progress = true;
  while (progress) {
    progress = false;
    for (const node of nodes) {
      if (kept.has(node.id)) continue;
      const reached = reachableLevel(node, level, promotion);
      if (reached >= 1 && node.preIds.every((id) => kept.has(id))) {
        kept.set(node.id, reached);
        progress = true;
      }
    }
  }
  return [...kept].map(([pointId, reached]) => ({ pointId, level: reached })).sort(byPointId);
}

export interface TraceChange {
  pointId: number;
  /** El nivel que tenía antes de recortarla (hasta 100: no es un valor de juego). */
  was: number;
}

/**
 * Lo que queda de las trazas con un nivel o una ascensión menores: sin las que ya no se alcanzan,
 * sin las que dependían de ellas y con las habilidades en su nuevo tope. Una traza que el catálogo
 * no conoce no se toca: decide el servidor.
 */
export function trimTraces(
  nodes: readonly RuleNode[],
  traces: readonly TraceLevel[],
  level: number,
  promotion: number,
): { traces: TraceLevel[]; changed: TraceChange[] } {
  const known = new Map(nodes.map((n) => [n.id, n]));
  const kept = new Map<number, number>();
  for (const trace of traces) {
    const node = known.get(trace.pointId);
    if (!node) {
      kept.set(trace.pointId, trace.level);
      continue;
    }
    const reached = reachableLevel(node, level, promotion);
    if (reached >= 1) kept.set(trace.pointId, Math.min(trace.level, reached));
  }
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of [...kept.keys()]) {
      const node = known.get(id);
      if (node && node.preIds.some((pre) => !kept.has(pre))) {
        kept.delete(id);
        progress = true;
      }
    }
  }
  const changed = traces.flatMap((t) => ((kept.get(t.pointId) ?? 0) < t.level ? [{ pointId: t.pointId, was: t.level }] : []));
  return { traces: traces.filter((t) => kept.has(t.pointId)).map((t) => ({ pointId: t.pointId, level: kept.get(t.pointId)! })), changed };
}

export type ActivationPlan =
  | { ok: true; ids: number[] }
  | { ok: false; reason: "locked" | "unknown"; blockedBy: number };

/** Qué hay que activar para encender una traza: sus previas apagadas, primero. Si alguna no se alcanza, cuál lo impide. */
export function activationPlan(
  nodes: readonly RuleNode[],
  traces: readonly TraceLevel[],
  id: number,
  level: number,
  promotion: number,
): ActivationPlan {
  const known = new Map(nodes.map((n) => [n.id, n]));
  const active = new Set(traces.filter((t) => t.level > 0).map((t) => t.pointId));
  const ids: number[] = [];
  const visit = (nodeId: number, depth: number): ActivationPlan | null => {
    const node = known.get(nodeId);
    if (!node || depth > nodes.length) return { ok: false, reason: "unknown", blockedBy: nodeId };
    if (active.has(nodeId) || ids.includes(nodeId)) return null;
    for (const pre of node.preIds) {
      const blocked = visit(pre, depth + 1);
      if (blocked) return blocked;
    }
    if (reachableLevel(node, level, promotion) < 1) return { ok: false, reason: "locked", blockedBy: nodeId };
    ids.push(nodeId);
    return null;
  };
  return visit(id, 0) ?? { ok: true, ids };
}

/** Una traza y todo lo que depende de ella. */
export function dependentsOf(nodes: readonly RuleNode[], id: number): number[] {
  const out = new Set([id]);
  let progress = true;
  while (progress) {
    progress = false;
    for (const node of nodes) {
      if (!out.has(node.id) && node.preIds.some((pre) => out.has(pre))) {
        out.add(node.id);
        progress = true;
      }
    }
  }
  return [...out];
}

export interface BuildInput {
  characterId: number;
  variantId: number;
  isTrailblazer: boolean;
  level: number;
  promotion: number;
  eidolon: number;
  enhancedId: number | null;
  traces: readonly TraceLevel[];
  cone: { id: number; level: number; promotion: number; superimposition: number } | null;
  /** El árbol completo del personaje, con las dos versiones. */
  nodes: readonly RuleNode[];
  /** Los conos de su vía que tiene el catálogo. */
  coneIds: ReadonlySet<number>;
}

function checkLevel(level: number, promotion: number, levelField: string, promotionField: string, out: BuildProblem[]): void {
  if (!isInt(level, 1, MAX_LEVEL)) {
    out.push({ campo: levelField, mensaje: `El nivel tiene que estar entre 1 y ${MAX_LEVEL}.` });
    return;
  }
  if (!isInt(promotion, 0, MAX_PROMOTION)) {
    out.push({ campo: promotionField, mensaje: `La ascensión tiene que estar entre 0 y ${MAX_PROMOTION}.` });
    return;
  }
  const [min, max] = ascensionRange(promotion);
  if (level < min || level > max) {
    out.push({
      campo: promotionField,
      mensaje: `Con la ascensión ${promotion} el nivel va de ${min} a ${max}, y elegiste el ${level}.`,
    });
  }
}

function checkTraces(input: BuildInput, out: BuildProblem[]): void {
  const mejorado = input.enhancedId !== null;
  const version = versionNodes(input.nodes, input.characterId, mejorado);
  const byId = new Map(version.map((n) => [n.id, n]));
  const accepted = new Map<number, number>();

  for (const { pointId, level } of input.traces) {
    const campo = `trazas.${pointId}`;
    const node = byId.get(pointId);
    if (!node) {
      out.push({ campo, mensaje: `La traza ${pointId} no pertenece a este personaje${mejorado ? " en su versión mejorada" : ""}.` });
      continue;
    }
    if (accepted.has(pointId)) {
      out.push({ campo, mensaje: `La traza ${pointId} está repetida.` });
      continue;
    }
    if (!isInt(level, 1, node.maxLevel)) {
      out.push({ campo, mensaje: `La traza ${pointId} va del nivel 1 al ${node.maxLevel}.` });
      continue;
    }
    const need = node.levels[level - 1];
    if (need && need.level > input.level) {
      out.push({ campo, mensaje: `El nivel ${level} de la traza ${pointId} pide el nivel ${need.level} del personaje.` });
      continue;
    }
    if (need && need.promotion > input.promotion) {
      out.push({ campo, mensaje: `El nivel ${level} de la traza ${pointId} pide la ascensión ${need.promotion}.` });
      continue;
    }
    accepted.set(pointId, level);
  }

  for (const node of version) if (isInitialNode(node) && !accepted.has(node.id)) accepted.set(node.id, 1);

  for (const pointId of accepted.keys()) {
    const missing = byId.get(pointId)!.preIds.find((pre) => !accepted.has(pre));
    if (missing !== undefined) out.push({ campo: `trazas.${pointId}`, mensaje: `La traza ${pointId} necesita antes la traza ${missing}.` });
  }
}

/**
 * Las reglas del personaje, el cono y las trazas que el servidor aplica al guardar. Devuelve todos los
 * problemas juntos; las reliquias las valida el servidor (T10b).
 */
export function checkBuild(input: BuildInput): BuildProblem[] {
  const out: BuildProblem[] = [];

  const variantOk = input.variantId === input.characterId || (input.isTrailblazer && input.variantId === input.characterId + 1);
  if (!variantOk) {
    out.push({
      campo: "varianteId",
      mensaje: input.isTrailblazer
        ? `La variante tiene que ser ${input.characterId} o ${input.characterId + 1}.`
        : `La variante tiene que ser ${input.characterId}.`,
    });
  }

  checkLevel(input.level, input.promotion, "nivel", "ascension", out);

  if (!isInt(input.eidolon, 0, 6)) out.push({ campo: "eidolon", mensaje: "El Eidolón va de 0 a 6." });

  if (input.enhancedId !== null && !(input.enhancedId === 1 && input.nodes.some((n) => isEnhancedNode(input.characterId, n.id)))) {
    out.push({
      campo: "mejoradoId",
      mensaje: input.enhancedId === 1 ? "Este personaje no tiene versión mejorada." : "La versión mejorada solo puede ser 1.",
    });
  }

  checkTraces(input, out);

  if (input.cone) {
    const { id, level, promotion, superimposition } = input.cone;
    if (!input.coneIds.has(id)) {
      out.push({ campo: "conoDeLuz.id", mensaje: `El cono de luz ${id} no está en el catálogo para la vía de este personaje.` });
    }
    checkLevel(level, promotion, "conoDeLuz.nivel", "conoDeLuz.ascension", out);
    if (!isInt(superimposition, 1, 5)) out.push({ campo: "conoDeLuz.superposicion", mensaje: "La superposición va de 1 a 5." });
  }
  return out;
}
