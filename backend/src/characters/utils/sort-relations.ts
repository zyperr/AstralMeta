import type { Character } from '../../entities/character.entity.js';

type CharacterRelations = Pick<
  Character,
  'promotions' | 'skills' | 'skill_trees' | 'ranks'
>;

/**
 * Ordena las listas del personaje en el lugar. Se hace acá porque TypeORM no puede ordenar
 * relaciones que lee por separado (`relationLoadStrategy: 'query'`).
 */
export function sortCharacterRelations(character: CharacterRelations): void {
  character.promotions.sort((a, b) => a.ascension_level - b.ascension_level);
  for (const promotion of character.promotions) {
    promotion.materials.sort((a, b) => a.id - b.id);
  }
  character.skills.sort((a, b) => a.id - b.id);
  character.skill_trees.sort((a, b) => a.id - b.id);
  character.ranks.sort((a, b) => a.rank - b.rank);
}
