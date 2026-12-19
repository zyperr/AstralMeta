import type { ApiSkillTree } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { buildCharacterSkillTrees } from './character-skill-trees.js';

const BASE = 'https://cdn.example/';

const tree = (id: number, icon = `icon/skill/${id}.png`): ApiSkillTree => ({
  id,
  max_level: 6,
  anchor: 'Point01',
  pre_points: ['2001', '2002'],
  levels: [
    { promotion: 2, level: 1, materials: [{ id: 111, num: 4 }] },
    { promotion: 3, level: 2, materials: [] },
  ],
  icon,
});

const trees: Record<string, ApiSkillTree> = {
  '2001': tree(2001),
  '2002': tree(2002, ''),
};

describe('buildCharacterSkillTrees', () => {
  it('arma el árbol con pre_points numéricos, icono completo y claves en orden', () => {
    const [result] = buildCharacterSkillTrees(['2001'], trees, BASE);
    expect(result.id).toBe(2001);
    expect(result.max_level).toBe(6);
    expect(result.anchor).toBe('Point01');
    expect(result.pre_points).toEqual([2001, 2002]);
    expect(result.icon).toBe('https://cdn.example/icon/skill/2001.png');
    expect(Object.keys(result)).toEqual(['id', 'max_level', 'anchor', 'pre_points', 'levels', 'icon']);
  });

  it('conserva las claves extra de cada nivel y convierte los materiales', () => {
    const [result] = buildCharacterSkillTrees(['2001'], trees, BASE);
    expect(result.levels).toEqual([
      { promotion: 2, level: 1, materials: [{ item_id: 111, quantity: 4 }] },
      { promotion: 3, level: 2, materials: [] },
    ]);
  });

  it('un árbol sin icon queda con icon null', () => {
    const [result] = buildCharacterSkillTrees(['2002'], trees, BASE);
    expect(result.icon).toBeNull();
  });

  it('saltea los árboles ausentes y respeta el orden', () => {
    const result = buildCharacterSkillTrees(['2002', '9999', '2001'], trees, BASE);
    expect(result.map((t) => t.id)).toEqual([2002, 2001]);
  });
});
