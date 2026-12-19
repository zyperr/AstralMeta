import type { ApiSkill } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { EMPTY_SKILL_COMBAT, type SkillCombatData } from './skill-combat.js';

export interface CharacterSkillDraft extends SkillCombatData {
  id: number;
  name: string;
  max_level: number;
  element: string;
  type_text: string;
  effect_text: string;
  desc: string;
  params: number[][];
  icon: string;
}

/** Arma las habilidades de un personaje en el orden de `skillIds`; las ausentes en `skills` se saltean. */
export function buildCharacterSkills(
  skillIds: string[],
  skills: Record<string, ApiSkill>,
  combat: Map<number, SkillCombatData>,
  baseUrl: string,
): CharacterSkillDraft[] {
  const result: CharacterSkillDraft[] = [];
  for (const skillId of skillIds) {
    const s = skills[skillId];
    if (!s) continue;
    result.push({
      id: Number(s.id),
      name: s.name,
      max_level: s.max_level,
      element: s.element,
      type_text: s.type_text,
      effect_text: s.effect_text,
      desc: s.desc,
      params: s.params,
      icon: baseUrl + s.icon,
      ...(combat.get(Number(s.id)) ?? EMPTY_SKILL_COMBAT),
    });
  }
  return result;
}
