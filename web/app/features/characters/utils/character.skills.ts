import type {
  CharacterSkill,
  CharacterSkillApi,
  SkillKind,
} from "../interfaces/character.interface";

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
  };
}

/** Ordena de forma estable por tipo: básico, habilidad, definitiva, talento, otros y técnica. */
function sortSkills(skills: CharacterSkill[]): CharacterSkill[] {
  return KIND_ORDER.flatMap((kind) => skills.filter((s) => s.kind === kind));
}

/**
 * Separa las habilidades de un personaje en el set normal y el mejorado.
 * El prefijo del set es el id sin sus dos últimos dígitos: el id del personaje (normal) o
 * "1" + id (mejorado). Ese segundo set solo es una versión mejorada si trae algún tipo
 * principal; si solo trae habilidades extra (mnemoduende…), se suman al set normal.
 */
export function splitSkillSets(
  characterId: number,
  skills: CharacterSkillApi[],
): { normal: CharacterSkill[]; enhanced: CharacterSkill[] | null } {
  const normalPrefix = String(characterId);
  const extraPrefix = `1${characterId}`;
  const normal: CharacterSkill[] = [];
  const extra: CharacterSkill[] = [];

  for (const api of skills) {
    if (!api.type_text) continue;
    const prefix = String(api.id).slice(0, -2);
    if (prefix === normalPrefix) {
      normal.push(toCharacterSkill(api));
    } else if (prefix === extraPrefix) {
      extra.push(toCharacterSkill(api));
    } else {
      console.warn(`Habilidad omitida (${api.id}): prefijo desconocido para el personaje ${characterId}`);
    }
  }

  if (extra.some((s) => s.kind !== "other")) {
    // Set mejorado; las habilidades extra que traiga también valen para el set normal.
    const extras = extra.filter((s) => s.kind === "other");
    return { normal: sortSkills([...normal, ...extras]), enhanced: sortSkills(extra) };
  }
  return { normal: sortSkills([...normal, ...extra]), enhanced: null };
}
