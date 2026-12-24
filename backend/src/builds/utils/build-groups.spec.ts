import { describe, expect, it } from 'vitest';
import {
  findDuplicateEntries,
  groupBuilds,
  groupRelicPieces,
  sortBuilds,
} from './build-groups.js';
import type {
  BuildRow,
  BuildSetPiece,
  LightConeSource,
  RelicPieceRow,
  RelicSetSource,
} from './build-groups.js';

const seeleStats = { hp: 931.392, atk: 640.332, def: 363.825, spd: 115 };

function cone(id: number, withStats = true): LightConeSource {
  return {
    id,
    name: `Cono ${id}`,
    rarity: 5,
    path: 'Hunt',
    icon: `icon/light_cone/${id}.png`,
    preview: 'preview',
    portrait: 'portrait',
    promotions: withStats
      ? {
          values: [
            {
              hp: { base: 489.6, step: 7.2 },
              atk: { base: 269.28, step: 3.96 },
              def: { base: 214.2, step: 3.15 },
            },
          ],
        }
      : {},
  };
}

function set(
  id: number,
  overrides: Partial<RelicSetSource> = {},
): RelicSetSource {
  return {
    id,
    name: `Set ${id}`,
    icon: `icon/relic/${id}.png`,
    desc_two: 'dos',
    desc_four: 'cuatro',
    is_planar: false,
    properties_two: [{ type: 'AttackAddedRatio', value: 0.12 }],
    properties_four: [{ type: 'SpeedAddedRatio', value: 0.06 }],
    ...overrides,
  };
}

function row(
  kind: BuildRow['kind'],
  item_id: number,
  priority: BuildRow['priority'],
  position: number,
  note: string | null = null,
  patch: string | null = null,
): BuildRow {
  return { kind, item_id, priority, position, note, patch };
}

function piece(
  id: number,
  setId: number,
  type: string,
  rarity = 5,
): RelicPieceRow {
  return {
    id,
    setId,
    name: `Pieza ${setId} ${type}`,
    rarity,
    type,
    icon: `icon/relic/${setId}_${type}.png`,
  };
}

const character = { element: 'Quantum', stats: seeleStats };

describe('findDuplicateEntries', () => {
  it('devuelve vacío si no hay repetidos, aunque el id coincida con otro kind', () => {
    expect(
      findDuplicateEntries([
        { kind: 'light_cone', itemId: 102 },
        { kind: 'relic_set', itemId: 102 },
      ]),
    ).toEqual([]);
  });

  it('reporta una sola vez el par repetido', () => {
    expect(
      findDuplicateEntries([
        { kind: 'relic_set', itemId: 102 },
        { kind: 'relic_set', itemId: 102 },
        { kind: 'relic_set', itemId: 102 },
      ]),
    ).toEqual(['El ítem 102 (relic_set) aparece más de una vez']);
  });
});

describe('sortBuilds', () => {
  it('ordena por prioridad, luego posición y luego id, sin mutar la entrada', () => {
    const input = [
      row('light_cone', 3, 'B', 1),
      row('light_cone', 2, 'S', 2),
      row('light_cone', 5, 'S', 1),
      row('light_cone', 1, 'S', 1),
      row('light_cone', 4, 'A', 1),
    ];
    const copy = [...input];

    expect(sortBuilds(input).map((r) => r.item_id)).toEqual([1, 5, 2, 4, 3]);
    expect(input).toEqual(copy);
  });
});

describe('groupRelicPieces', () => {
  it('ordena por ranura aunque lleguen desordenadas y separa por set', () => {
    const result = groupRelicPieces([
      piece(3, 102, 'FOOT'),
      piece(2, 306, 'OBJECT'),
      piece(1, 102, 'HEAD'),
      piece(4, 306, 'NECK'),
      piece(5, 102, 'BODY'),
      piece(6, 102, 'HAND'),
    ]);

    expect(result.get(102)?.map((p) => p.slot)).toEqual([
      'HEAD',
      'HAND',
      'BODY',
      'FOOT',
    ]);
    expect(result.get(306)?.map((p) => p.slot)).toEqual(['NECK', 'OBJECT']);
  });

  it('elige la pieza de mayor rareza por ranura y devuelve esa rareza', () => {
    const result = groupRelicPieces([
      piece(10, 102, 'HEAD', 3),
      piece(11, 102, 'HEAD', 5),
      piece(12, 102, 'HEAD', 4),
    ]);

    expect(result.get(102)).toEqual<BuildSetPiece[]>([
      {
        slot: 'HEAD',
        name: 'Pieza 102 HEAD',
        icon: 'icon/relic/102_HEAD.png',
        rarity: 5,
      },
    ]);
  });

  it('con la misma rareza se queda con el id menor', () => {
    const result = groupRelicPieces([
      { ...piece(20, 102, 'HEAD'), name: 'Segunda' },
      { ...piece(15, 102, 'HEAD'), name: 'Primera' },
    ]);

    expect(result.get(102)?.[0].name).toBe('Primera');
  });

  it('ignora filas con una ranura desconocida', () => {
    const result = groupRelicPieces([
      piece(1, 102, 'HEAD'),
      piece(2, 102, 'WING'),
      piece(3, 999, 'RARO'),
    ]);

    expect(result.get(102)?.map((p) => p.slot)).toEqual(['HEAD']);
    expect(result.has(999)).toBe(false);
  });

  it('un set incompleto devuelve solo lo que hay', () => {
    const result = groupRelicPieces([
      piece(1, 102, 'HEAD'),
      piece(2, 102, 'FOOT'),
    ]);

    expect(result.get(102)?.map((p) => p.slot)).toEqual(['HEAD', 'FOOT']);
  });

  it('sin filas devuelve un mapa vacío', () => {
    expect(groupRelicPieces([]).size).toBe(0);
  });
});

describe('groupBuilds', () => {
  it('devuelve la forma vacía sin recomendaciones', () => {
    const { builds, missing } = groupBuilds({
      rows: [],
      lightCones: new Map(),
      relicSets: new Map(),
      character,
    });

    expect(missing).toEqual([]);
    expect(builds).toEqual({
      patch: null,
      basis: {
        level: 80,
        character: { hp: 931.39, atk: 640.33, def: 363.83, spd: 115 },
        light_cone_id: null,
        light_cone: null,
      },
      light_cones: [],
      relic_sets: [],
      planars: [],
      main_stats: [],
    });
  });

  describe('patch', () => {
    const patchOf = (rows: BuildRow[]) =>
      groupBuilds({
        rows,
        lightCones: new Map([[1, cone(1)]]),
        relicSets: new Map(),
        character,
      }).builds.patch;

    it('lo toma de las filas', () => {
      expect(patchOf([row('light_cone', 1, 'S', 1, null, '3.8')])).toBe('3.8');
    });

    it('es null sin filas o si las filas no tienen parche', () => {
      expect(patchOf([])).toBeNull();
      expect(patchOf([row('light_cone', 1, 'S', 1)])).toBeNull();
    });

    it('con valores distintos usa el primero no nulo en el orden de sortBuilds', () => {
      const rows = [
        row('light_cone', 3, 'B', 1, null, '3.6'),
        row('relic_set', 102, 'A', 1, null, '3.7'),
        row('light_cone', 1, 'S', 1),
      ];

      expect(patchOf(rows)).toBe('3.7');
    });
  });

  it('usa el primer cono ordenado como base del cálculo', () => {
    const { builds } = groupBuilds({
      rows: [
        row('light_cone', 2, 'A', 1),
        row('light_cone', 1, 'S', 1),
        row('relic_set', 102, 'S', 1),
      ],
      lightCones: new Map([
        [1, cone(1)],
        [2, cone(2, false)],
      ]),
      relicSets: new Map([[102, set(102)]]),
      character,
    });

    expect(builds.basis.light_cone_id).toBe(1);
    expect(builds.basis.light_cone).toEqual({
      hp: 1058.4,
      atk: 582.12,
      def: 463.05,
    });
    expect(builds.light_cones.map((c) => c.light_cone.id)).toEqual([1, 2]);
    expect(builds.light_cones[0].light_cone.stats_lv80).toEqual({
      hp: 1058.4,
      atk: 582.12,
      def: 463.05,
    });
    expect(builds.light_cones[1].light_cone.stats_lv80).toBeNull();

    const [entry] = builds.relic_sets;
    expect(entry.impact.two[0]).toMatchObject({
      base: 1222.45,
      gained: 146.69,
    });
    expect(entry.impact.four?.[0]).toMatchObject({ gained: 6.9 });
  });

  it('pone las piezas en cada set y [] cuando faltan', () => {
    const { builds } = groupBuilds({
      rows: [row('relic_set', 102, 'S', 1), row('planar', 306, 'S', 1)],
      lightCones: new Map(),
      relicSets: new Map([
        [102, set(102)],
        [
          306,
          set(306, { is_planar: true, desc_four: null, properties_four: null }),
        ],
      ]),
      relicPieces: groupRelicPieces([
        piece(1, 102, 'BODY'),
        piece(2, 102, 'HEAD'),
      ]),
      character,
    });

    expect(builds.relic_sets[0].set.pieces.map((p) => p.slot)).toEqual([
      'HEAD',
      'BODY',
    ]);
    expect(builds.planars[0].set.pieces).toEqual([]);
  });

  it('sin conos calcula solo con el personaje', () => {
    const { builds } = groupBuilds({
      rows: [row('relic_set', 102, 'S', 1)],
      lightCones: new Map(),
      relicSets: new Map([[102, set(102)]]),
      character,
    });

    expect(builds.basis.light_cone_id).toBeNull();
    expect(builds.relic_sets[0].impact.two[0]).toMatchObject({
      base: 640.33,
      gained: 76.84,
    });
  });

  it('en planares el impacto de 4 piezas es null y se separa de las cavernas', () => {
    const planar = set(306, {
      is_planar: true,
      desc_four: null,
      properties_two: [{ type: 'QuantumAddedRatio', value: 0.1 }],
      properties_four: null,
    });
    const { builds } = groupBuilds({
      rows: [
        row('planar', 306, 'S', 1, 'Mejor opción'),
        row('relic_set', 102, 'A', 1),
      ],
      lightCones: new Map(),
      relicSets: new Map([
        [306, planar],
        [102, set(102)],
      ]),
      character,
    });

    expect(builds.relic_sets.map((s) => s.set.id)).toEqual([102]);
    expect(builds.planars).toHaveLength(1);
    expect(builds.planars[0].note).toBe('Mejor opción');
    expect(builds.planars[0].impact.four).toBeNull();
    expect(builds.planars[0].impact.two[0]).toMatchObject({
      kind: 'element_damage',
      applies: true,
    });
  });

  it('con bonus de 4 piezas condicional (lista vacía) devuelve impacto vacío', () => {
    const { builds } = groupBuilds({
      rows: [row('relic_set', 102, 'S', 1)],
      lightCones: new Map(),
      relicSets: new Map([[102, set(102, { properties_four: [] })]]),
      character,
    });

    expect(builds.relic_sets[0].impact.four).toEqual([]);
  });

  it('sin ascensión 6 deja base y gained en null', () => {
    const { builds } = groupBuilds({
      rows: [row('relic_set', 102, 'S', 1)],
      lightCones: new Map(),
      relicSets: new Map([[102, set(102)]]),
      character: { element: 'Quantum', stats: null },
    });

    expect(builds.basis.character).toBeNull();
    expect(builds.relic_sets[0].impact.two[0]).toMatchObject({
      base: null,
      gained: null,
    });
  });

  it('omite los ítems inexistentes y los informa en missing', () => {
    const { builds, missing } = groupBuilds({
      rows: [
        row('light_cone', 999, 'S', 1),
        row('light_cone', 1, 'A', 1),
        row('relic_set', 888, 'S', 1),
      ],
      lightCones: new Map([[1, cone(1)]]),
      relicSets: new Map(),
      character,
    });

    expect(builds.light_cones.map((c) => c.light_cone.id)).toEqual([1]);
    expect(builds.basis.light_cone_id).toBe(1);
    expect(builds.relic_sets).toEqual([]);
    expect(missing).toEqual([
      { kind: 'light_cone', itemId: 999 },
      { kind: 'relic_set', itemId: 888 },
    ]);
  });

  it('calcula las principales con el cono base del primer cono ordenado', () => {
    const { builds } = groupBuilds({
      rows: [row('light_cone', 2, 'A', 1), row('light_cone', 1, 'S', 1)],
      lightCones: new Map([
        [1, cone(1)],
        [2, cone(2, false)],
      ]),
      relicSets: new Map(),
      character,
      mainStats: {
        selected: { OBJECT: ['AttackAddedRatio'] },
        options: new Map([
          [
            'OBJECT',
            [
              {
                property: 'AttackAddedRatio',
                name: 'ATQ',
                is_percent: true,
                base: 0.06912,
                step: 0.024192,
              },
            ],
          ],
        ]),
      },
    });

    expect(builds.main_stats).toHaveLength(1);
    expect(builds.main_stats[0].slot).toBe('OBJECT');
    expect(builds.main_stats[0].options).toHaveLength(1);
    expect(builds.main_stats[0].options[0]).toMatchObject({
      type: 'AttackAddedRatio',
      value_at_15: 0.432,
      impact: { base: 1222.45, gained: 528.1 },
    });
  });
});
