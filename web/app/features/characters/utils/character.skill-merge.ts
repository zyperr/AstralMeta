import { hasValueMarkers } from "../../../core/utils/game-text";
import type { CharacterSkill, SkillCombat } from "../interfaces/character.interface";

const CANCEL_EFFECT = "Cancelar";

function hasBreak(combat: SkillCombat | null): combat is SkillCombat {
  return combat !== null && combat.breakMain + combat.breakAll + combat.breakAdjacent > 0;
}

/** Los valores de un golpe interno son parte de los de su habilidad principal. */
function isContained(hit: CharacterSkill, main: CharacterSkill): boolean {
  const values = hit.params[0] ?? [];
  return values.length > 0 && values.every((value) => main.params[0]?.includes(value));
}

/** Principal de una habilidad que no aporta nada propio, o null si hay que mostrarla. */
function findMain(skill: CharacterSkill, mains: CharacterSkill[]): CharacterSkill | null {
  if (hasValueMarkers(skill.desc)) return null;
  const candidates = mains.filter((main) => main.type === skill.type);
  const container = candidates.find((main) => isContained(skill, main));
  if (!skill.desc.trim() || skill.effect === CANCEL_EFFECT) {
    return container ?? candidates[0] ?? null;
  }
  return hasBreak(skill.combat) ? (container ?? null) : null;
}

function addBreak(main: SkillCombat, hits: SkillCombat[]): SkillCombat {
  const total = { ...main };
  for (const hit of hits) {
    total.breakMain += hit.breakMain;
    total.breakAll += hit.breakAll;
    total.breakAdjacent += hit.breakAdjacent;
  }
  return total;
}

/**
 * Quita las tarjetas que repiten a otra del mismo tipo: golpes internos, vacías y "Cancelar".
 * Su ruptura se suma a la principal solo si esta no tiene: si tiene, ya trae el total.
 * Espera las habilidades de una sola versión (normal o mejorada).
 */
export function mergeRepeatedSkills(skills: CharacterSkill[]): CharacterSkill[] {
  const mains = skills.filter((skill) => hasValueMarkers(skill.desc));
  const mainOf = new Map<CharacterSkill, CharacterSkill>();
  for (const skill of skills) {
    const main = findMain(skill, mains);
    if (main) mainOf.set(skill, main);
  }

  return skills
    .filter((skill) => !mainOf.has(skill))
    .map((skill) => {
      if (!skill.combat || hasBreak(skill.combat)) return skill;
      const hits = [...mainOf]
        .filter(([, main]) => main === skill)
        .map(([hit]) => hit.combat)
        .filter(hasBreak);
      return hits.length > 0 ? { ...skill, combat: addBreak(skill.combat, hits) } : skill;
    });
}
