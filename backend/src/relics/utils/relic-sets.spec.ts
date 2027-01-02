import { describe, expect, it } from 'vitest';
import type { ApiRelicSet } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { parseRelicSets } from './relic-sets.js';

const raw: Record<string, ApiRelicSet> = {
  '306': {
    id: '306',
    name: 'Salsotto inerte',
    desc: ['La Prob. CRIT aumenta en un 8%.'],
    properties: [[{ type: 'CriticalChanceBase', value: 0.08 }]],
    icon: 'icon/relic/306.png',
  },
  '102': {
    id: '102',
    name: 'Pistolera de la espiga silvestre',
    desc: ['ATQ +12%.', 'La VEL del portador aumenta en un 6%.'],
    properties: [
      [{ type: 'AttackAddedRatio', value: 0.12 }],
      [{ type: 'SpeedAddedRatio', value: 0.06 }],
    ],
    icon: 'icon/relic/102.png',
  },
  '101': {
    id: '101',
    name: 'Transeúnte de la nube pasajera',
    desc: ['Curación realizada +10%.', 'Al entrar en combate, el equipo recupera 1 pt.'],
    properties: [[{ type: 'HealRatioBase', value: 0.1 }], []],
    icon: 'icon/relic/101.png',
  },
};

describe('parseRelicSets', () => {
  it('parsea una caverna con bonus de 2 y 4 piezas fijos', () => {
    const { sets } = parseRelicSets(raw);
    const set = sets.find((s) => s.id === 102);
    expect(set).toEqual({
      id: 102,
      name: 'Pistolera de la espiga silvestre',
      desc_two: 'ATQ +12%.',
      desc_four: 'La VEL del portador aumenta en un 6%.',
      properties_two: [{ type: 'AttackAddedRatio', value: 0.12 }],
      properties_four: [{ type: 'SpeedAddedRatio', value: 0.06 }],
      icon: 'icon/relic/102.png',
      is_planar: false,
    });
  });

  it('marca como planar el set con una sola descripción', () => {
    const set = parseRelicSets(raw).sets.find((s) => s.id === 306);
    expect(set?.is_planar).toBe(true);
    expect(set?.desc_four).toBeNull();
    expect(set?.properties_four).toBeNull();
    expect(set?.properties_two).toEqual([
      { type: 'CriticalChanceBase', value: 0.08 },
    ]);
  });

  it('guarda [] en properties_four si el bonus de 4 piezas es condicional', () => {
    const set = parseRelicSets(raw).sets.find((s) => s.id === 101);
    expect(set?.is_planar).toBe(false);
    expect(set?.properties_four).toEqual([]);
    expect(set?.desc_four).toContain('Al entrar en combate');
  });

  it('resuelve las marcas de género del nombre', () => {
    const { sets } = parseRelicSets({
      '127': {
        ...raw['102'],
        id: '127',
        name: 'Salvado{F#ra}{M#r} que reforja el mundo',
      },
    });
    expect(sets[0].name).toBe('Salvador que reforja el mundo');
  });

  it('ordena por id', () => {
    expect(parseRelicSets(raw).sets.map((s) => s.id)).toEqual([101, 102, 306]);
  });

  it('omite los ids inválidos y los informa en skipped', () => {
    const { sets, skipped } = parseRelicSets({
      ...raw,
      abc: { ...raw['102'], id: 'abc' },
    });
    expect(sets).toHaveLength(3);
    expect(skipped).toEqual(['abc']);
  });

  it('filtra las propiedades mal formadas', () => {
    const bad = {
      '110': {
        id: '110',
        name: 'Raro',
        desc: ['a', 'b'],
        properties: [
          [
            { type: 'AttackAddedRatio', value: 0.12 },
            { type: 5, value: 0.1 },
            { type: 'SpeedAddedRatio', value: Number.NaN },
            { type: 'DefenceAddedRatio', value: '0.1' },
          ],
          [],
        ],
        icon: 'icon/relic/110.png',
      },
    } as unknown as Record<string, ApiRelicSet>;
    const { sets } = parseRelicSets(bad);
    expect(sets[0].properties_two).toEqual([
      { type: 'AttackAddedRatio', value: 0.12 },
    ]);
  });
});
