/** Tipos y funciones compartidas para calcular materiales de ascensión, nivel y rastros. */

/** Cantidad de un material (por id de ítem del juego). */
export interface MaterialStack {
  itemId: number;
  quantity: number;
}

/** Datos para mostrar un material. */
export interface MaterialItem {
  id: number;
  name: string;
  rarity: number;
  icon: string | null;
}

export type UpgradeSkillKind =
  | "basic"
  | "skill"
  | "ultimate"
  | "talent"
  | "memoSkill"
  | "memoTalent"
  | "elation";

/** Costo de subir una habilidad a un nivel. */
export interface SkillUpgradeStep {
  /** Nivel al que se llega con este paso. */
  level: number;
  /** Ascensión mínima requerida. */
  requiredAscension: number;
  /** Nivel de personaje mínimo requerido; 0 si no hay. */
  requiredLevel: number;
  materials: MaterialStack[];
}

export interface SkillUpgradeCost {
  anchor: string;
  kind: UpgradeSkillKind;
  label: string;
  maxLevel: number;
  /** steps[0] = nivel 1 (normalmente gratis), steps[n] = costo de llegar al nivel n + 1. */
  steps: SkillUpgradeStep[];
}

/** Costo de desbloquear un rastro. */
export interface TraceCost {
  anchor: string;
  /** true = rastro mayor (Point06..08), false = menor (Point09..18). */
  major: boolean;
  requiredAscension: number;
  requiredLevel: number;
  materials: MaterialStack[];
}

/** Costos de materiales de un personaje, listos para calcular. */
export interface CharacterMaterialCosts {
  /** Índice i = costo de pasar de A(i) a A(i+1); largo 6. */
  ascensions: MaterialStack[][];
  skills: SkillUpgradeCost[];
  traces: TraceCost[];
  items: Record<number, MaterialItem>;
}

/** Tabla de EXP de nivel y libros de EXP. */
export interface ExpTable {
  /** EXP para pasar de nivel a nivel + 1 (clave = nivel). */
  levelExp: Record<number, number>;
  /** Libros de EXP ordenados por EXP ascendente. */
  books: { itemId: number; exp: number }[];
  items: Record<number, MaterialItem>;
}

/**
 * Respuesta de GET /progression/exp?type=1 (EXP necesaria por nivel y libros de EXP).
 * Mantener sincronizado con backend/src/progression/progression.controller.ts.
 */
export interface ProgressionExpApi {
  /** `exp` = EXP para pasar de `level` a `level + 1`; null en el último nivel. */
  levels: { level: number; exp: number | null }[];
  materials: {
    item_id: number;
    exp: number;
    name: string;
    rarity: number;
    icon: string | null;
  }[];
}

/**
 * Nivel máximo de cada ascensión: A0 llega a 20, A1 a 30 … A6 a 80.
 * Es una regla del juego que la API no expone; por eso vive acá.
 */
export const ASCENSION_MAX_LEVEL = [20, 30, 40, 50, 60, 70, 80] as const;

export const MIN_CHARACTER_LEVEL = 1;
export const MAX_CHARACTER_LEVEL = 80;

/** Id del ítem "Crédito" en el juego. */
export const CREDIT_ITEM_ID = 2;

/** EXP que se compra con 1 crédito al subir de nivel. Es una regla del juego que la API no trae. */
export const EXP_PER_CREDIT = 10;

/** Créditos para subir de nivel con `exp` de EXP: 1 por cada 10, redondeando hacia arriba. */
export function levelCredits(exp: number): number {
  return Number.isFinite(exp) && exp > 0 ? Math.ceil(exp / EXP_PER_CREDIT) : 0;
}

/** Nivel mínimo con el que se puede estar en una ascensión: 1 en A0 y, después, el tope de la anterior. */
function minLevelOfAscension(ascension: number): number {
  return ascension === 0 ? MIN_CHARACTER_LEVEL : ASCENSION_MAX_LEVEL[ascension - 1];
}

/**
 * Ascensiones posibles para un nivel. En un nivel límite hay dos: con nivel 20 vale A0 (antes de
 * ascender) o A1 (ya ascendido), con 30 vale A1 o A2, etc.
 */
export function ascensionsForLevel(level: number): number[] {
  return ASCENSION_MAX_LEVEL.flatMap((max, ascension) =>
    level >= minLevelOfAscension(ascension) && level <= max ? [ascension] : [],
  );
}

export function isValidLevelAscension(level: number, ascension: number): boolean {
  return ascensionsForLevel(level).includes(ascension);
}

/** Progreso de un personaje: nivel, ascensión y nivel de cada habilidad (clave = anchor, p. ej. "Point03"). */
export interface CharacterProgress {
  level: number;
  ascension: number;
  skills: Record<string, number>;
}

/** Lo que elige el jugador: dónde está, a dónde quiere llegar y si incluye los rastros. */
export interface MaterialPlan {
  current: CharacterProgress;
  target: CharacterProgress;
  includeTraces: boolean;
}

/** Aviso (no bloquea): el objetivo pide algo que exige más ascensión o nivel que el objetivo elegido. */
export interface MaterialWarning {
  /** Qué lo origina: nombre de la habilidad, "Rastro mayor" o "Rastro menor". */
  source: string;
  level?: number;
  requiredAscension?: number;
  requiredLevel?: number;
  message: string;
}

export interface MaterialGroups {
  ascension: MaterialStack[];
  level: MaterialStack[];
  /**
   * Ascensión y nivel juntos, con cada ítem una sola vez: el Crédito suma el de ascensión y el de
   * subir de nivel. Es solo una vista; no se vuelve a sumar en `total`.
   */
  ascensionAndLevel: MaterialStack[];
  skills: MaterialStack[];
}

export interface CreditsBreakdown {
  ascension: number;
  level: number;
  skills: number;
  traces: number;
}

/** El orden de las keys es el orden en que se muestran los sumandos. */
const CREDIT_PART_LABELS: Record<keyof CreditsBreakdown, string> = {
  ascension: "ascensión",
  level: "nivel",
  skills: "habilidades",
  traces: "rastros",
};

/**
 * Suma los créditos de los sumandos pedidos (`parts`) y devuelve el total junto con los sumandos
 * mayores que 0, en el orden ascensión, nivel, habilidades y rastros (cada uno por separado).
 */
export function creditBreakdown(
  credits: CreditsBreakdown,
  parts: readonly (keyof CreditsBreakdown)[],
): { total: number; parts: { label: string; value: number }[] } {
  const included = (Object.keys(CREDIT_PART_LABELS) as (keyof CreditsBreakdown)[])
    .filter((key) => parts.includes(key) && credits[key] > 0)
    .map((key) => ({ label: CREDIT_PART_LABELS[key], value: credits[key] }));
  return { total: included.reduce((sum, p) => sum + p.value, 0), parts: included };
}

export interface MaterialsResult {
  /** El plan ya normalizado, que es el que se usó para calcular. */
  plan: MaterialPlan;
  groups: MaterialGroups;
  /** Suma de los tres grupos, con cada ítem una sola vez. */
  total: MaterialStack[];
  /**
   * Desglose de los créditos: los de las ascensiones, los de subir de nivel (0 si no hay tabla de EXP),
   * los de las habilidades y los de los rastros (0 si no están incluidos). `ascension + level` son los
   * de `groups.ascensionAndLevel`; `skills + traces` son los de `groups.skills`; los cuatro juntos son
   * los del `total`.
   */
  credits: CreditsBreakdown;
  /** EXP de nivel necesaria, sus créditos y los libros equivalentes; null si no hay tabla de EXP. */
  exp: { total: number; credits: number; books: MaterialStack[] } | null;
  warnings: MaterialWarning[];
  /** Nombre, rareza e ícono de los ítems, para mostrarlos. */
  items: Record<number, MaterialItem>;
}

/** Suma las cantidades de un mismo ítem (en orden de aparición) y descarta las no positivas. */
export function mergeStacks(stacks: readonly MaterialStack[]): MaterialStack[] {
  const byItem = new Map<number, number>();
  for (const { itemId, quantity } of stacks) {
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    byItem.set(itemId, (byItem.get(itemId) ?? 0) + quantity);
  }
  return [...byItem].map(([itemId, quantity]) => ({ itemId, quantity }));
}

/** Plan por defecto: de nivel 1 / A0 a nivel 80 / A6, cada habilidad de 1 a su máximo, con rastros. */
export function defaultPlan(costs: CharacterMaterialCosts): MaterialPlan {
  const current: Record<string, number> = {};
  const target: Record<string, number> = {};
  for (const skill of costs.skills) {
    current[skill.anchor] = 1;
    target[skill.anchor] = skill.maxLevel;
  }
  return {
    current: { level: MIN_CHARACTER_LEVEL, ascension: 0, skills: current },
    target: { level: MAX_CHARACTER_LEVEL, ascension: 6, skills: target },
    includeTraces: true,
  };
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** De las ascensiones válidas para el nivel, la más cercana a la pedida. */
function nearestAscension(level: number, ascension: number): number {
  const candidates = ascensionsForLevel(level);
  const wanted = Number.isFinite(ascension) ? ascension : candidates[0];
  return candidates.reduce((best, a) =>
    Math.abs(a - wanted) < Math.abs(best - wanted) ? a : best,
  );
}

/**
 * Deja el plan en un estado coherente:
 * - Nivel: entero entre 1 y 80 (un valor no numérico pasa a 1).
 * - Ascensión: si no corresponde al nivel, se usa la válida más cercana (nivel 50 con A0 pasa a A3).
 * - Habilidades: solo las del personaje, enteros entre 1 y su máximo. Si falta una, vale 1 en el actual
 *   y el valor del actual en el objetivo.
 * - El objetivo nunca es menor que el actual: se sube el nivel, la ascensión y cada habilidad.
 */
export function normalizePlan(plan: MaterialPlan, costs: CharacterMaterialCosts): MaterialPlan {
  const currentLevel = clampInt(plan.current.level, MIN_CHARACTER_LEVEL, MAX_CHARACTER_LEVEL);
  const currentAscension = nearestAscension(currentLevel, plan.current.ascension);

  const targetLevel = Math.max(
    currentLevel,
    clampInt(plan.target.level, MIN_CHARACTER_LEVEL, MAX_CHARACTER_LEVEL),
  );
  // Si el objetivo quedó por debajo de la ascensión actual, se sube a esa (siempre es válida para el nivel).
  const targetAscension = Math.max(
    currentAscension,
    nearestAscension(targetLevel, plan.target.ascension),
  );

  const currentSkills: Record<string, number> = {};
  const targetSkills: Record<string, number> = {};
  for (const skill of costs.skills) {
    const cur = clampInt(plan.current.skills[skill.anchor] ?? 1, 1, skill.maxLevel);
    const tgt = clampInt(plan.target.skills[skill.anchor] ?? cur, 1, skill.maxLevel);
    currentSkills[skill.anchor] = cur;
    targetSkills[skill.anchor] = Math.max(cur, tgt);
  }

  return {
    current: { level: currentLevel, ascension: currentAscension, skills: currentSkills },
    target: { level: targetLevel, ascension: targetAscension, skills: targetSkills },
    includeTraces: plan.includeTraces,
  };
}

/**
 * Convierte EXP en libros: usa el libro más grande mientras alcance y el resto lo cubre con el más
 * chico redondeando hacia arriba (puede sobrar EXP). Omite las cantidades en 0.
 * `books` puede venir en cualquier orden.
 */
export function expToBooks(exp: number, books: { itemId: number; exp: number }[]): MaterialStack[] {
  const valid = books.filter((b) => Number.isFinite(b.exp) && b.exp > 0);
  if (!Number.isFinite(exp) || exp <= 0 || valid.length === 0) return [];

  const descending = [...valid].sort((a, b) => b.exp - a.exp);
  const smallest = descending[descending.length - 1];
  const stacks: MaterialStack[] = [];
  let remaining = exp;
  for (const book of descending) {
    const quantity =
      book === smallest ? Math.ceil(remaining / book.exp) : Math.floor(remaining / book.exp);
    remaining -= quantity * book.exp;
    if (quantity > 0) stacks.push({ itemId: book.itemId, quantity });
  }
  return stacks;
}

/**
 * Ordena para mostrar: Crédito primero, luego rareza descendente y nombre ascendente (es);
 * los ítems sin información van al final, ordenados por id.
 */
export function sortMaterials(
  stacks: readonly MaterialStack[],
  items: Record<number, MaterialItem>,
): MaterialStack[] {
  const rank = (stack: MaterialStack): number => {
    if (stack.itemId === CREDIT_ITEM_ID) return 0;
    return items[stack.itemId] ? 1 : 2;
  };
  return [...stacks].sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank !== 0) return byRank;
    const infoA = items[a.itemId];
    const infoB = items[b.itemId];
    if (!infoA || !infoB || rank(a) === 0) return a.itemId - b.itemId;
    return infoB.rarity - infoA.rarity || infoA.name.localeCompare(infoB.name, "es");
  });
}

/** EXP para pasar de `from` a `to`: suma de los niveles from..to-1. Null si falta algún nivel en la tabla. */
function expBetween(table: ExpTable, from: number, to: number): number | null {
  let total = 0;
  for (let level = from; level < to; level++) {
    const exp = table.levelExp[level];
    if (exp === undefined) return null;
    total += exp;
  }
  return total;
}

/**
 * Calcula los materiales para ir del progreso actual al objetivo. Normaliza el plan antes de calcular.
 */
export function calculateMaterials(
  costs: CharacterMaterialCosts,
  expTable: ExpTable | null,
  plan: MaterialPlan,
): MaterialsResult {
  const normalized = normalizePlan(plan, costs);
  const { current, target } = normalized;

  const ascension = mergeStacks(
    costs.ascensions.slice(current.ascension, target.ascension).flat(),
  );

  const expTotal = expTable ? expBetween(expTable, current.level, target.level) : null;
  const exp =
    expTable && expTotal !== null
      ? {
          total: expTotal,
          credits: levelCredits(expTotal),
          books: expToBooks(expTotal, expTable.books),
        }
      : null;

  const skillStacks: MaterialStack[] = [];
  const traceStacks: MaterialStack[] = [];
  const warnings: MaterialWarning[] = [];

  for (const skill of costs.skills) {
    const from = current.skills[skill.anchor] ?? 1;
    const to = target.skills[skill.anchor] ?? from;
    const steps = skill.steps.filter((s) => s.level > from && s.level <= to);
    for (const step of steps) skillStacks.push(...step.materials);

    // Primer paso que exige la mayor ascensión: es el que realmente traba al jugador.
    const maxRequired = Math.max(0, ...steps.map((s) => s.requiredAscension));
    if (maxRequired > target.ascension) {
      const blocking = steps.find((s) => s.requiredAscension === maxRequired);
      warnings.push({
        source: skill.label,
        level: blocking?.level,
        requiredAscension: maxRequired,
        message: `${skill.label} nivel ${blocking?.level}: requiere ascensión ${maxRequired}`,
      });
    }
  }

  if (plan.includeTraces) {
    for (const major of [true, false]) {
      const traces = costs.traces.filter((t) => t.major === major);
      for (const trace of traces) traceStacks.push(...trace.materials);
      if (traces.length === 0) continue;

      const source = major ? "Rastro mayor" : "Rastro menor";
      const label = major ? "Rastros mayores" : "Rastros menores";
      const requiredAscension = Math.max(...traces.map((t) => t.requiredAscension));
      if (requiredAscension > target.ascension) {
        warnings.push({
          source,
          requiredAscension,
          message: `${label}: requiere ascensión ${requiredAscension}`,
        });
      }
      const requiredLevel = Math.max(...traces.map((t) => t.requiredLevel));
      if (requiredLevel > target.level) {
        warnings.push({
          source,
          requiredLevel,
          message: `${label}: requiere nivel ${requiredLevel}`,
        });
      }
    }
  }

  const level =
    exp && exp.credits > 0
      ? [{ itemId: CREDIT_ITEM_ID, quantity: exp.credits }, ...exp.books]
      : (exp?.books ?? []);

  const groups: MaterialGroups = {
    ascension,
    level,
    ascensionAndLevel: mergeStacks([...ascension, ...level]),
    // Habilidades y rastros juntos: es lo que muestra la pestaña "Habilidades y rastros".
    skills: mergeStacks([...skillStacks, ...traceStacks]),
  };

  // Los stacks sin mergear pueden repetir el Crédito: se suman todos.
  const creditsOf = (stacks: readonly MaterialStack[]) =>
    stacks
      .filter((s) => s.itemId === CREDIT_ITEM_ID)
      .reduce((sum, s) => sum + s.quantity, 0);

  return {
    plan: normalized,
    groups,
    total: mergeStacks([...groups.ascension, ...groups.level, ...groups.skills]),
    credits: {
      ascension: creditsOf(groups.ascension),
      level: creditsOf(groups.level),
      skills: creditsOf(skillStacks),
      traces: creditsOf(traceStacks),
    },
    exp,
    warnings,
    items: { ...costs.items, ...(expTable?.items ?? {}) },
  };
}

/**
 * Convierte la respuesta de GET /progression/exp?type=1 en la tabla de EXP.
 * Devuelve null si no hay niveles válidos o no hay libros de EXP.
 */
export function toExpTable(api: ProgressionExpApi): ExpTable | null {
  const levelExp: Record<number, number> = {};
  for (const l of api?.levels ?? []) {
    if (Number.isInteger(l.level) && l.level >= 1 && typeof l.exp === "number" && l.exp > 0) {
      levelExp[l.level] = l.exp;
    }
  }

  const items: Record<number, MaterialItem> = {};
  const books: ExpTable["books"] = [];
  for (const m of api?.materials ?? []) {
    if (!Number.isInteger(m.item_id) || !(m.exp > 0)) continue;
    books.push({ itemId: m.item_id, exp: m.exp });
    items[m.item_id] = {
      id: m.item_id,
      name: m.name,
      rarity: Number.isFinite(m.rarity) ? m.rarity : 0,
      icon: m.icon ?? null,
    };
  }
  books.sort((a, b) => a.exp - b.exp);

  if (Object.keys(levelExp).length === 0 || books.length === 0) return null;
  return { levelExp, books, items };
}
