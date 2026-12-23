import { describe, expect, it } from 'vitest';
import { parseRelicMainAffixes } from './relic-main-affixes.js';

const properties = {
  AttackDelta: { type: 'AttackDelta', name: 'ATQ', percent: false },
  FireAddedRatio: {
    type: 'FireAddedRatio',
    name: 'Aumento de Daño de Fuego',
    percent: true,
  },
};

const raw = {
  '52': {
    id: '52',
    affixes: {
      '1': {
        affix_id: '1',
        property: 'AttackDelta',
        base: 56.448,
        step: 19.7568,
      },
    },
  },
  '55': {
    id: '55',
    affixes: {
      '7': {
        affix_id: '7',
        property: 'FireAddedRatio',
        base: 0.06,
        step: 0.02,
      },
    },
  },
};

describe('parseRelicMainAffixes', () => {
  it('toma el afijo de ATQ plano del grupo 52 con nombre de properties', () => {
    const { rows, skipped } = parseRelicMainAffixes(raw, properties);
    expect(skipped).toEqual([]);
    expect(rows[0]).toEqual({
      group_id: 52,
      affix_id: 1,
      property: 'AttackDelta',
      name: 'ATQ',
      is_percent: false,
      base: 56.448,
      step: 19.7568,
    });
  });

  it('marca como porcentual el daño elemental', () => {
    const { rows } = parseRelicMainAffixes(raw, properties);
    const fire = rows.find((r) => r.property === 'FireAddedRatio');
    expect(fire?.name).toBe('Aumento de Daño de Fuego');
    expect(fire?.is_percent).toBe(true);
  });

  it('convierte los ids string a número', () => {
    const { rows } = parseRelicMainAffixes(raw, properties);
    for (const row of rows) {
      expect(Number.isInteger(row.group_id)).toBe(true);
      expect(Number.isInteger(row.affix_id)).toBe(true);
    }
    expect(rows.map((r) => [r.group_id, r.affix_id])).toEqual([
      [52, 1],
      [55, 7],
    ]);
  });

  it('usa el tipo como nombre y false si falta la propiedad', () => {
    const { rows } = parseRelicMainAffixes(raw, {});
    expect(rows[0].name).toBe('AttackDelta');
    expect(rows[0].is_percent).toBe(false);
  });

  it('manda a skipped las entradas inválidas', () => {
    const { rows, skipped } = parseRelicMainAffixes(
      {
        '433': {
          id: '433',
          affixes: {
            '1': { affix_id: 'x', property: 'AttackDelta', base: 1, step: 1 },
            '2': { affix_id: '2', property: '', base: 1, step: 1 },
            '3': { affix_id: '3', property: 'AttackDelta', base: NaN, step: 1 },
            '4': { affix_id: '4', property: 'AttackDelta', base: 1, step: '2' },
            '5': { affix_id: '5', property: 'AttackDelta', base: 1, step: 2 },
          },
        },
        abc: { id: 'abc', affixes: {} },
      },
      properties,
    );
    expect(skipped).toEqual(['433/1', '433/2', '433/3', '433/4', 'abc']);
    expect(rows).toHaveLength(1);
    expect(rows[0].affix_id).toBe(5);
  });

  it('devuelve vacío si el JSON crudo no es un objeto', () => {
    for (const bad of [null, undefined, 'x', 3, []]) {
      expect(parseRelicMainAffixes(bad, properties)).toEqual({
        rows: [],
        skipped: [],
      });
    }
  });
});
