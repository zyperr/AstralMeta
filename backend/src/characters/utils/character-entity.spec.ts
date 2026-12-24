import type {
  ApiCharacter,
  ApiCharacterPromotion,
  ApiSkill,
  ApiSkillTree,
} from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { buildCharacter, buildCharacters, type CharacterParts } from './character-entity.js';
import type { RankDraft } from './character-ranks.js';

const BASE = 'https://cdn.example/';

const char = (id: number, skills: string[] = [], skillTrees: string[] = []): ApiCharacter => ({
  id,
  name: `Personaje ${id}`,
  rarity: 5,
  path: 'Hunt',
  element: 'Quantum',
  max_sp: 120,
  ranks: [],
  skills,
  skill_trees: skillTrees,
  icon: `icon/character/${id}.png`,
  preview: `image/character_preview/${id}.png`,
  portrait: `image/character_portrait/${id}.png`,
});

const parts: CharacterParts = { promotions: [], skills: [], skillTrees: [] };

const rank: RankDraft = {
  id: 910101,
  rank: 1,
  name: 'Eidolón',
  desc: 'texto',
  params: [],
  icon: 'icon/rank.png',
  level_up_skills: {},
};

describe('buildCharacter', () => {
  it('sin intro ni ranks no incluye esas claves y respeta el orden', () => {
    const result = buildCharacter(char(9101), parts, null, null, BASE);
    expect('intro' in result).toBe(false);
    expect('ranks' in result).toBe(false);
    expect(Object.keys(result)).toEqual([
      'id',
      'name',
      'rarity',
      'path',
      'element',
      'max_sp',
      'icon',
      'preview',
      'portrait',
      'promotions',
      'skills',
      'skill_trees',
    ]);
    expect(result.icon).toBe('https://cdn.example/icon/character/9101.png');
    expect(result.preview).toBe('https://cdn.example/image/character_preview/9101.png');
    expect(result.portrait).toBe('https://cdn.example/image/character_portrait/9101.png');
  });

  it('con intro y ranks los coloca entre max_sp e icon', () => {
    const result = buildCharacter(
      char(9101),
      parts,
      { intros: new Map([[9101, 'Una intro']]) },
      { ranks: new Map([[9101, [rank]]]) },
      BASE,
    );
    expect(result.intro).toBe('Una intro');
    expect(result.ranks).toEqual([rank]);
    expect(Object.keys(result).slice(5, 9)).toEqual(['max_sp', 'intro', 'ranks', 'icon']);
  });

  it('intro faltante -> null y ranks faltantes -> []', () => {
    const result = buildCharacter(
      char(9101),
      parts,
      { intros: new Map() },
      { ranks: new Map() },
      BASE,
    );
    expect(result.intro).toBeNull();
    expect(result.ranks).toEqual([]);
  });
});

describe('buildCharacters', () => {
  const rawChars = {
    '9101': char(9101, ['1001']),
    '9102': char(9102, [], ['2001']),
  };
  const rawPromos: Record<string, ApiCharacterPromotion> = {
    '9101': {
      id: 9101,
      values: [
        {
          hp: { base: 1, step: 1 },
          atk: { base: 1, step: 1 },
          def: { base: 1, step: 1 },
          spd: { base: 1, step: 1 },
          taunt: { base: 1, step: 1 },
          crit_rate: { base: 1, step: 1 },
          crit_dmg: { base: 1, step: 1 },
        },
      ],
      materials: [[{ id: 111, num: 2 }]],
    },
  };
  const rawSkills: Record<string, ApiSkill> = {
    '1001': {
      id: 1001,
      name: 'Hab',
      max_level: 10,
      element: 'Quantum',
      type_text: 'Básico',
      effect_text: 'Daño',
      desc: 'd',
      params: [[1]],
      icon: 'icon/skill/1001.png',
    },
  };
  const rawTrees: Record<string, ApiSkillTree> = {
    '2001': {
      id: 2001,
      max_level: 1,
      anchor: 'Point01',
      pre_points: [],
      levels: [{ materials: [] }],
      icon: '',
      name: 'Saqueo',
      desc: '',
      params: [[5]],
    },
  };

  it('respeta el orden de claves del objeto crudo y usa las promociones por clave', () => {
    const result = buildCharacters(rawChars, rawPromos, rawSkills, rawTrees, new Map(), null, null, BASE);
    expect(result.map((c) => c.id)).toEqual([9101, 9102]);
    expect(result[0].promotions).toHaveLength(1);
    expect(result[0].promotions[0].materials).toEqual([{ item_id: 111, quantity: 2 }]);
    expect(result[1].promotions).toEqual([]);
  });

  it('arma habilidades y árboles de cada personaje', () => {
    const result = buildCharacters(rawChars, rawPromos, rawSkills, rawTrees, new Map(), null, null, BASE);
    expect(result[0].skills.map((s) => s.id)).toEqual([1001]);
    expect(result[0].skill_trees).toEqual([]);
    expect(result[1].skills).toEqual([]);
    expect(result[1].skill_trees.map((t) => t.id)).toEqual([2001]);
    expect(result[1].skill_trees[0].icon).toBeNull();
    expect(result[1].skill_trees[0].name).toBe('Saqueo');
    expect(result[1].skill_trees[0].desc).toBeNull();
    expect(result[1].skill_trees[0].params).toEqual([[5]]);
  });
});
