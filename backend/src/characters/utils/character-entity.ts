import type { DeepPartial } from 'typeorm';
import type { Character } from '../../entities/character.entity.js';
import type {
  ApiCharacter,
  ApiCharacterPromotion,
  ApiSkill,
  ApiSkillTree,
} from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import type { RankDraft } from './character-ranks.js';
import { buildPromotions, type PromotionDraft } from './character-promotions.js';
import { buildCharacterSkills, type CharacterSkillDraft } from './character-skills.js';
import {
  buildCharacterSkillTrees,
  type CharacterSkillTreeDraft,
} from './character-skill-trees.js';
import type { SkillCombatData } from './skill-combat.js';

export type ParsedCharacter = Omit<
  DeepPartial<Character>,
  'promotions' | 'skills' | 'skill_trees' | 'ranks'
> & {
  id: number;
  name: string;
  path: string;
  element: string;
  icon: string;
  preview: string;
  portrait: string;
  intro?: string | null;
  ranks?: RankDraft[];
  promotions: PromotionDraft[];
  skills: CharacterSkillDraft[];
  skill_trees: CharacterSkillTreeDraft[];
};

export interface CharacterParts {
  promotions: PromotionDraft[];
  skills: CharacterSkillDraft[];
  skillTrees: CharacterSkillTreeDraft[];
}

/** Resultado de buildIntroMap: solo se usa el mapa de introducciones. */
export interface IntroSource {
  intros: Map<number, string>;
}

/** Resultado de buildRanksByCharacter: solo se usa el mapa de eidolones. */
export interface RanksSource {
  ranks: Map<number, RankDraft[]>;
}

/**
 * Arma el objeto que se guarda de un personaje. Las claves `intro` y `ranks` solo se
 * incluyen si su fuente está disponible (así no se pisa lo ya guardado cuando falla la descarga).
 */
export function buildCharacter(
  char: ApiCharacter,
  parts: CharacterParts,
  introResult: IntroSource | null,
  ranksResult: RanksSource | null,
  baseUrl: string,
): ParsedCharacter {
  return {
    id: Number(char.id),
    name: char.name,
    rarity: char.rarity,
    path: char.path,
    element: char.element,
    max_sp: char.max_sp,
    ...(introResult ? { intro: introResult.intros.get(Number(char.id)) ?? null } : {}),
    ...(ranksResult ? { ranks: ranksResult.ranks.get(Number(char.id)) ?? [] } : {}),
    icon: baseUrl + char.icon,
    preview: baseUrl + char.preview,
    portrait: baseUrl + char.portrait,
    promotions: parts.promotions,
    skills: parts.skills,
    skill_trees: parts.skillTrees,
  };
}

/** Arma todos los personajes en el orden de `rawChars`. */
export function buildCharacters(
  rawChars: Record<string, ApiCharacter>,
  rawPromos: Record<string, ApiCharacterPromotion>,
  rawSkills: Record<string, ApiSkill>,
  rawTrees: Record<string, ApiSkillTree>,
  combat: Map<number, SkillCombatData>,
  introResult: IntroSource | null,
  ranksResult: RanksSource | null,
  baseUrl: string,
): ParsedCharacter[] {
  const characters: ParsedCharacter[] = [];
  for (const key in rawChars) {
    const char = rawChars[key];
    characters.push(
      buildCharacter(
        char,
        {
          promotions: buildPromotions(rawPromos[key]),
          skills: buildCharacterSkills(char.skills, rawSkills, combat, baseUrl),
          skillTrees: buildCharacterSkillTrees(char.skill_trees, rawTrees, baseUrl),
        },
        introResult,
        ranksResult,
        baseUrl,
      ),
    );
  }
  return characters;
}
