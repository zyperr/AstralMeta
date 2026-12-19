import type { ApiSkill } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { buildCharacterSkills } from './character-skills.js';
import { EMPTY_SKILL_COMBAT, type SkillCombatData } from './skill-combat.js';

const BASE = 'https://cdn.example/';

const skill = (id: number): ApiSkill => ({
  id,
  name: `Habilidad ${id}`,
  max_level: 10,
  element: 'Fire',
  type_text: 'Ataque básico',
  effect_text: 'Daño',
  desc: `desc ${id}`,
  params: [[0.5], [0.6]],
  icon: `icon/skill/${id}.png`,
});

const skills: Record<string, ApiSkill> = { '1001': skill(1001), '1002': skill(1002) };

const combatData: SkillCombatData = {
  energy_gain: 20,
  break_main: 30,
  break_all: null,
  break_adjacent: null,
  sp_cost: null,
  sp_gain: 1,
};

describe('buildCharacterSkills', () => {
  it('arma la habilidad con el icono completo y los datos de combate', () => {
    const [result] = buildCharacterSkills(['1001'], skills, new Map([[1001, combatData]]), BASE);
    expect(result).toEqual({
      id: 1001,
      name: 'Habilidad 1001',
      max_level: 10,
      element: 'Fire',
      type_text: 'Ataque básico',
      effect_text: 'Daño',
      desc: 'desc 1001',
      params: [[0.5], [0.6]],
      icon: 'https://cdn.example/icon/skill/1001.png',
      ...combatData,
    });
    expect(Object.keys(result).slice(0, 9)).toEqual([
      'id',
      'name',
      'max_level',
      'element',
      'type_text',
      'effect_text',
      'desc',
      'params',
      'icon',
    ]);
  });

  it('sin datos de combate usa EMPTY_SKILL_COMBAT', () => {
    const [result] = buildCharacterSkills(['1002'], skills, new Map(), BASE);
    expect(result).toMatchObject(EMPTY_SKILL_COMBAT);
  });

  it('saltea las habilidades ausentes y respeta el orden', () => {
    const result = buildCharacterSkills(['1002', '9999', '1001'], skills, new Map(), BASE);
    expect(result.map((s) => s.id)).toEqual([1002, 1001]);
  });

  it('sin ids devuelve []', () => {
    expect(buildCharacterSkills([], skills, new Map(), BASE)).toEqual([]);
  });
});
