import type { ApiCharacterPromotion } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { buildPromotions } from './character-promotions.js';

const stat = (base: number, step: number) => ({ base, step });

const value = (offset: number) => ({
  hp: stat(100 + offset, 10),
  atk: stat(50 + offset, 5),
  def: stat(40 + offset, 4),
  spd: stat(100, 0),
  taunt: stat(100, 0),
  crit_rate: stat(0.05, 0),
  crit_dmg: stat(0.5, 0),
});

const promo: ApiCharacterPromotion = {
  id: 9001,
  values: [value(0), value(20)],
  materials: [[], [{ id: 111, num: 3 }, { id: 222, num: 5 }]],
};

describe('buildPromotions', () => {
  it('arma un nivel por cada valor con las claves en orden', () => {
    const result = buildPromotions(promo);
    expect(result).toHaveLength(2);
    expect(result[1].ascension_level).toBe(1);
    expect(result[1].hp_base).toBe(120);
    expect(result[1].hp_step).toBe(10);
    expect(result[1].crit_rate_base).toBe(0.05);
    expect(Object.keys(result[0])).toEqual([
      'ascension_level',
      'hp_base',
      'hp_step',
      'atk_base',
      'atk_step',
      'def_base',
      'def_step',
      'spd_base',
      'spd_step',
      'taunt_base',
      'taunt_step',
      'crit_rate_base',
      'crit_rate_step',
      'crit_dmg_base',
      'crit_dmg_step',
      'materials',
    ]);
  });

  it('convierte los materiales a item_id numérico y quantity', () => {
    expect(buildPromotions(promo)[1].materials).toEqual([
      { item_id: 111, quantity: 3 },
      { item_id: 222, quantity: 5 },
    ]);
  });

  it('devuelve [] si no hay promoción o no tiene values', () => {
    expect(buildPromotions(undefined)).toEqual([]);
    expect(buildPromotions({ id: 1, materials: [] } as unknown as ApiCharacterPromotion)).toEqual([]);
  });

  it('un índice sin materiales queda con materials []', () => {
    const result = buildPromotions({ ...promo, materials: [[{ id: 111, num: 3 }]] });
    expect(result[0].materials).toHaveLength(1);
    expect(result[1].materials).toEqual([]);
  });
});
