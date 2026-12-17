import type {
  CharacterDetailApi,
  CharacterMaterialCosts,
  ExpTable,
  MaterialInfoApi,
  MaterialItem,
  MaterialStack,
  ProgressionExpApi,
  SkillTreeApi,
  SkillUpgradeCost,
  SkillUpgradeStep,
  TraceCost,
  UpgradeSkillKind,
} from "../interfaces/character.interface";
import { mergeStacks } from "./character.materials";

/** Habilidades que se suben con materiales, por anchor. Point05 (técnica) es gratis y se ignora. */
const SKILL_ANCHORS: Record<string, { kind: UpgradeSkillKind; label: string }> = {
  Point01: { kind: "basic", label: "ATQ básico" },
  Point02: { kind: "skill", label: "Habilidad" },
  Point03: { kind: "ultimate", label: "Definitiva" },
  Point04: { kind: "talent", label: "Talento" },
  Point19: { kind: "memoSkill", label: "Habilidad de mnemoduende" },
  Point20: { kind: "memoTalent", label: "Talento de mnemoduende" },
};

const MAJOR_TRACE_RANGE = { from: 6, to: 8 };
const MINOR_TRACE_RANGE = { from: 9, to: 18 };

/** Cantidad de ascensiones con costo (A0→A1 … A5→A6). */
const ASCENSION_STEPS = 6;

/** Número del anchor ("Point07" → 7); null si no tiene el formato esperado. */
function anchorNumber(anchor: string): number | null {
  const match = /^Point(\d+)$/.exec(anchor);
  return match ? Number(match[1]) : null;
}

function toStacks(
  materials: { item_id: number; quantity: number }[] | undefined,
): MaterialStack[] {
  return mergeStacks(
    (materials ?? [])
      .filter((m) => Number.isInteger(m.item_id) && Number.isFinite(m.quantity))
      .map((m) => ({ itemId: m.item_id, quantity: m.quantity })),
  );
}

function positiveOrZero(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function toSkillCost(tree: SkillTreeApi): SkillUpgradeCost | null {
  const meta = SKILL_ANCHORS[tree.anchor];
  if (!meta || !Number.isInteger(tree.max_level) || tree.max_level < 1) return null;

  const steps: SkillUpgradeStep[] = (tree.levels ?? []).map((l, index) => ({
    level: index + 1,
    requiredAscension: positiveOrZero(l.promotion),
    requiredLevel: positiveOrZero(l.level),
    materials: toStacks(l.materials),
  }));

  return { anchor: tree.anchor, kind: meta.kind, label: meta.label, maxLevel: tree.max_level, steps };
}

function toTraceCost(tree: SkillTreeApi, number: number): TraceCost | null {
  const inRange = (r: { from: number; to: number }) => number >= r.from && number <= r.to;
  const major = inRange(MAJOR_TRACE_RANGE);
  if (!major && !inRange(MINOR_TRACE_RANGE)) return null;

  // Un rastro se desbloquea una sola vez: su costo está en el primer (y único) nivel.
  const level = tree.levels?.[0];
  if (!level) return null;
  return {
    anchor: tree.anchor,
    major,
    requiredAscension: positiveOrZero(level.promotion),
    requiredLevel: positiveOrZero(level.level),
    materials: toStacks(level.materials),
  };
}

function toItem(key: string, info: MaterialInfoApi): MaterialItem | null {
  const id = Number.isInteger(info?.id) ? info.id : Number(key);
  if (!Number.isInteger(id) || typeof info?.name !== "string") return null;
  return {
    id,
    name: info.name,
    rarity: Number.isFinite(info.rarity) ? info.rarity : 0,
    icon: info.icon ?? null,
  };
}

/**
 * Arma los costos de materiales del personaje (ascensiones, habilidades y rastros) a partir de la
 * respuesta de GET /characters/:id. Los componentes nunca ven los `skill_trees` crudos.
 * Descarta cantidades no positivas, ignora la técnica (Point05) y los anchors desconocidos, y
 * agrupa los ítems repetidos dentro de un mismo paso. Si falta `materials_info`, `items` queda vacío.
 */
export function toMaterialCosts(api: CharacterDetailApi): CharacterMaterialCosts {
  const ascensions: MaterialStack[][] = Array.from({ length: ASCENSION_STEPS }, (_, i) => {
    const promotion = (api.promotions ?? []).find((p) => p.ascension_level === i);
    return toStacks(promotion?.materials);
  });

  const skills: SkillUpgradeCost[] = [];
  const traces: TraceCost[] = [];
  const trees = (api.skill_trees ?? [])
    .map((tree) => ({ tree, number: anchorNumber(tree.anchor) }))
    .filter((e): e is { tree: SkillTreeApi; number: number } => e.number !== null)
    .sort((a, b) => a.number - b.number);

  for (const { tree, number } of trees) {
    const skill = toSkillCost(tree);
    if (skill) {
      skills.push(skill);
      continue;
    }
    const trace = toTraceCost(tree, number);
    if (trace) traces.push(trace);
  }

  const items: Record<number, MaterialItem> = {};
  for (const [key, info] of Object.entries(api.materials_info ?? {})) {
    const item = toItem(key, info);
    if (item) items[item.id] = item;
  }

  return { ascensions, skills, traces, items };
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
