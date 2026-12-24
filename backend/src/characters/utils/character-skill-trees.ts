import type { SkillTreeLevel } from '../../entities/chatacter_skill_tree.entity.js';
import type { ApiSkillTree } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

/** Mismo tipo que guarda la entidad: así el borrador y la columna no pueden divergir. */
export type CharacterSkillTreeLevelDraft = SkillTreeLevel;

export interface CharacterSkillTreeDraft {
  id: number;
  max_level: number;
  anchor: string;
  pre_points: number[];
  levels: CharacterSkillTreeLevelDraft[];
  icon: string | null;
  name: string | null;
  desc: string | null;
  params: number[][];
}

/** Los textos vacíos de la fuente (habilidades y bonificaciones menores) se guardan como null. */
function textOrNull(text: string | undefined): string | null {
  return text?.trim() ? text : null;
}

/** Arma el árbol de rastros de un personaje en el orden de `treeIds`; los ausentes en `trees` se saltean. */
export function buildCharacterSkillTrees(
  treeIds: string[],
  trees: Record<string, ApiSkillTree>,
  baseUrl: string,
): CharacterSkillTreeDraft[] {
  const result: CharacterSkillTreeDraft[] = [];
  for (const treeId of treeIds) {
    const t = trees[treeId];
    if (!t) continue;
    result.push({
      id: Number(t.id),
      max_level: t.max_level,
      anchor: t.anchor,
      pre_points: t.pre_points.map(Number),
      levels: t.levels.map((level) => ({
        ...level,
        materials: level.materials.map((mat) => ({
          item_id: Number(mat.id),
          quantity: mat.num,
        })),
      })),
      icon: t.icon ? baseUrl + t.icon : null,
      name: textOrNull(t.name),
      desc: textOrNull(t.desc),
      params: t.params ?? [],
    });
  }
  return result;
}
