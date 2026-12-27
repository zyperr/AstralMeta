import type {
  CharacterSkill,
  CharacterSkillApi,
  SkillCombat,
  SkillKind,
} from "../interfaces/character.interface";
import { mergeRepeatedSkills } from "./character.skill-merge";
import { SKILL_ID_DIGITS, splitByVersion } from "./character.versions";

const KIND_BY_TYPE: Record<string, SkillKind> = {
  "ATQ básico": "basic",
  "Habilidad básica": "skill",
  "Habilidad definitiva": "ultimate",
  Talento: "talent",
  Técnica: "technique",
};

/** Etiqueta corta para las pestañas de habilidades. */
const TAB_LABELS: Record<string, string> = {
  "ATQ básico": "ATQ básico",
  "Habilidad básica": "Habilidad",
  "Habilidad definitiva": "Definitiva",
  Talento: "Talento",
  Técnica: "Técnica",
};

/** Orden de las habilidades dentro de un set. */
const KIND_ORDER: SkillKind[] = ["basic", "skill", "ultimate", "talent", "other", "technique"];

export function skillKind(typeText: string): SkillKind {
  return KIND_BY_TYPE[typeText] ?? "other";
}

export function skillTabLabel(type: string): string {
  return TAB_LABELS[type] ?? type;
}

/** Nivel inicial del slider: el máximo base del juego (sin los niveles extra por eidolones). */
export function defaultSkillLevel(kind: SkillKind, maxLevel: number): number {
  let level: number;
  switch (kind) {
    case "basic":
      level = Math.min(6, maxLevel);
      break;
    case "skill":
    case "ultimate":
    case "talent":
      level = Math.min(10, maxLevel);
      break;
    case "technique":
      level = maxLevel;
      break;
    default:
      level = maxLevel >= 15 ? 10 : maxLevel >= 10 ? 6 : maxLevel;
  }
  return Math.max(1, level);
}

/** La ruptura es 0 cuando no hay: si es null, el sync no pudo cargar los datos. */
function toSkillCombat(api: CharacterSkillApi): SkillCombat | null {
  if (api.break_main === undefined || api.break_main === null) return null;
  return {
    energyGain: api.energy_gain ?? null,
    breakMain: api.break_main,
    breakAll: api.break_all ?? 0,
    breakAdjacent: api.break_adjacent ?? 0,
    spCost: api.sp_cost ?? null,
    spGain: api.sp_gain ?? null,
  };
}

export function toCharacterSkill(api: CharacterSkillApi): CharacterSkill {
  const kind = skillKind(api.type_text);
  return {
    id: api.id,
    name: api.name,
    type: api.type_text,
    kind,
    effect: api.effect_text ?? "",
    maxLevel: api.max_level,
    defaultLevel: defaultSkillLevel(kind, api.max_level),
    params: api.params ?? [],
    desc: api.desc ?? "",
    icon: api.icon ?? "",
    combat: toSkillCombat(api),
  };
}

/** Ordena de forma estable por tipo: básico, habilidad, definitiva, talento, otros y técnica. */
function sortSkills(skills: CharacterSkill[]): CharacterSkill[] {
  return KIND_ORDER.flatMap((kind) => skills.filter((s) => s.kind === kind));
}

/**
 * Separa las habilidades de un personaje en el set normal y el mejorado (ver `splitByVersion`).
 * El set "1" + id solo es una versión mejorada si trae algún tipo principal; si solo trae
 * habilidades extra (mnemoduende…), se suman al set normal.
 */
export function splitSkillSets(
  characterId: number,
  skills: CharacterSkillApi[],
): { normal: CharacterSkill[]; enhanced: CharacterSkill[] | null } {
  const sets = splitByVersion(
    characterId,
    skills.filter((api) => api.type_text),
    SKILL_ID_DIGITS,
  );
  for (const api of sets.unknown) {
    console.warn(`Habilidad omitida (${api.id}): prefijo desconocido para el personaje ${characterId}`);
  }
  const normal = mergeRepeatedSkills(sets.normal.map(toCharacterSkill));
  const extra = mergeRepeatedSkills(sets.enhanced.map(toCharacterSkill));

  if (extra.some((s) => s.kind !== "other")) {
    // Set mejorado; las habilidades extra que traiga también valen para el set normal.
    const extras = extra.filter((s) => s.kind === "other");
    return { normal: sortSkills([...normal, ...extras]), enhanced: sortSkills(extra) };
  }
  return { normal: sortSkills([...normal, ...extra]), enhanced: null };
}
