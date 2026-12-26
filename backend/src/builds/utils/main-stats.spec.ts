import { describe, expect, it } from 'vitest';
import { characterStatsAt80 } from './build-impact.js';
import type { LightConeBaseStats } from './build-impact.js';
import {
  MAIN_STAT_LEVEL,
  MAIN_STAT_RARITY,
  buildSlotOptions,
  calculateMainStats,
  mainStatValue,
  resolveSlotGroups,
  validateMainStats,
} from './main-stats.js';
import type { MainAffixRow, MainStatEntry } from './main-stats.js';

const seele = {
  element: 'Quantum',
  stats: characterStatsAt80([
    {
      ascension_level: 6,
      hp_base: 430.848,
      hp_step: 6.336,
      atk_base: 296.208,
      atk_step: 4.356,
      def_base: 168.3,
      def_step: 2.475,
      spd_base: 115,
      spd_step: 0,
    },
  ]),
};

const enLaNoche: LightConeBaseStats = { hp: 1058.4, atk: 582.12, def: 463.05 };

const HP_RATIO = { base: 0.06912, step: 0.024192 };
const DEF_RATIO = { base: 0.0864, step: 0.03024 };
const ELEMENT = { base: 0.062208, step: 0.021773 };

let nextAffixId = 1;
function affix(
  group_id: number,
  property: string,
  name: string,
  is_percent: boolean,
  growth: { base: number; step: number },
): MainAffixRow {
  return {
    group_id,
    affix_id: nextAffixId++,
    property,
    name,
    is_percent,
    ...growth,
  };
}

const AFFIXES: MainAffixRow[] = [
  affix(51, 'HPDelta', 'PV', false, { base: 112.896, step: 39.5136 }),
  affix(52, 'AttackDelta', 'ATQ', false, { base: 56.448, step: 19.7568 }),
  affix(53, 'HPAddedRatio', 'PV', true, HP_RATIO),
  affix(53, 'AttackAddedRatio', 'ATQ', true, HP_RATIO),
  affix(53, 'DefenceAddedRatio', 'DEF', true, DEF_RATIO),
  affix(53, 'CriticalChanceBase', 'Prob. CRIT', true, {
    base: 0.05184,
    step: 0.018144,
  }),
  affix(53, 'CriticalDamageBase', 'DAÑO CRIT', true, {
    base: 0.10368,
    step: 0.036288,
  }),
  affix(53, 'HealRatioBase', 'Bono de curación', true, {
    base: 0.055296,
    step: 0.019354,
  }),
  affix(53, 'StatusProbabilityBase', 'Prob. de efecto', true, HP_RATIO),
  affix(54, 'HPAddedRatio', 'PV', true, HP_RATIO),
  affix(54, 'AttackAddedRatio', 'ATQ', true, HP_RATIO),
  affix(54, 'DefenceAddedRatio', 'DEF', true, DEF_RATIO),
  affix(54, 'SpeedDelta', 'VEL', false, { base: 4.032, step: 1.4 }),
  affix(55, 'AttackAddedRatio', 'ATQ', true, HP_RATIO),
  affix(55, 'FireAddedRatio', 'Aumento de Daño de Fuego', true, ELEMENT),
  affix(55, 'QuantumAddedRatio', 'Aumento de Daño Cuántico', true, ELEMENT),
  affix(56, 'BreakDamageAddedRatioBase', 'Efecto de ruptura', true, {
    base: 0.10368,
    step: 0.036288,
  }),
  affix(56, 'SPRatioBase', 'Regeneración de energía', true, {
    base: 0.031104,
    step: 0.010886,
  }),
  affix(56, 'AttackAddedRatio', 'ATQ', true, HP_RATIO),
];

const GROUPS_5 = new Map([
  ['HEAD', 51],
  ['HAND', 52],
  ['BODY', 53],
  ['FOOT', 54],
  ['NECK', 55],
  ['OBJECT', 56],
] as const);

const options = buildSlotOptions(new Map(GROUPS_5), AFFIXES);

function optionOf(entries: MainStatEntry[], slot: string) {
  return entries.find((e) => e.slot === slot)?.options[0];
}

function calculate(
  selected: Parameters<typeof calculateMainStats>[0]['selected'],
) {
  return calculateMainStats({
    selected,
    options,
    character: seele,
    lightConeStats: enLaNoche,
  });
}

describe('mainStatValue', () => {
  it('calcula base + paso × nivel a +15 por defecto', () => {
    expect(MAIN_STAT_LEVEL).toBe(15);
    expect(MAIN_STAT_RARITY).toBe(5);
    expect(mainStatValue({ base: 112.896, step: 39.5136 })).toBe(705.6);
    expect(mainStatValue({ base: 4.032, step: 1.4 })).toBe(25.032);
    expect(mainStatValue({ base: 0.06912, step: 0.024192 })).toBe(0.432);
  });

  it('acepta otro nivel', () => {
    expect(mainStatValue({ base: 10, step: 2 }, 0)).toBe(10);
    expect(mainStatValue({ base: 10, step: 2 }, 3)).toBe(16);
  });
});

describe('resolveSlotGroups', () => {
  it('toma el grupo de cada ranura a 5 estrellas', () => {
    const relics = [
      { type: 'HEAD', rarity: 5, mainAffixId: 51 },
      { type: 'BODY', rarity: 5, mainAffixId: 53 },
      { type: 'BODY', rarity: 5, mainAffixId: 53 },
      { type: 'OBJECT', rarity: 5, mainAffixId: 56 },
    ];
    expect(resolveSlotGroups(relics)).toEqual(
      new Map([
        ['HEAD', 51],
        ['BODY', 53],
        ['OBJECT', 56],
      ]),
    );
  });

  it('en 4 estrellas con varios grupos elige el más usado y, en empate, el menor id', () => {
    const relics = [
      { type: 'BODY', rarity: 4, mainAffixId: 433 },
      { type: 'BODY', rarity: 4, mainAffixId: 434 },
      { type: 'BODY', rarity: 4, mainAffixId: 434 },
      { type: 'BODY', rarity: 4, mainAffixId: 43 },
      { type: 'BODY', rarity: 4, mainAffixId: 436 },
      { type: 'BODY', rarity: 5, mainAffixId: 53 },
    ];
    expect(resolveSlotGroups(relics, 4).get('BODY')).toBe(434);
    expect(
      resolveSlotGroups(
        [
          { type: 'BODY', rarity: 4, mainAffixId: 436 },
          { type: 'BODY', rarity: 4, mainAffixId: 43 },
        ],
        4,
      ).get('BODY'),
    ).toBe(43);
  });

  it('ignora otras rarezas, grupos nulos y ranuras desconocidas', () => {
    const relics = [
      { type: 'BODY', rarity: 4, mainAffixId: 43 },
      { type: 'FOOT', rarity: 5, mainAffixId: null },
      { type: 'ROBOT', rarity: 5, mainAffixId: 99 },
    ];
    expect(resolveSlotGroups(relics).size).toBe(0);
  });
});

describe('buildSlotOptions', () => {
  it('lista las opciones del grupo de cada ranura ordenadas por id de afijo', () => {
    const shuffled = [...AFFIXES].reverse();
    const result = buildSlotOptions(new Map([['FOOT', 54]]), shuffled);
    expect(result.get('FOOT')?.map((o) => o.property)).toEqual([
      'HPAddedRatio',
      'AttackAddedRatio',
      'DefenceAddedRatio',
      'SpeedDelta',
    ]);
    expect(result.get('FOOT')?.[3]).toEqual({
      property: 'SpeedDelta',
      name: 'VEL',
      is_percent: false,
      base: 4.032,
      step: 1.4,
    });
  });

  it('deja la ranura sin opciones si el grupo no está sincronizado', () => {
    expect(
      buildSlotOptions(new Map([['BODY', 999]]), AFFIXES).get('BODY'),
    ).toEqual([]);
  });
});

describe('validateMainStats', () => {
  it('no da errores con principales válidas o sin cargar', () => {
    expect(validateMainStats({}, options)).toEqual([]);
    expect(
      validateMainStats(
        {
          BODY: ['CriticalDamageBase', 'CriticalChanceBase'],
          FOOT: ['SpeedDelta'],
        },
        options,
      ),
    ).toEqual([]);
  });

  it('rechaza VEL en el torso y lista las opciones', () => {
    expect(validateMainStats({ BODY: ['SpeedDelta'] }, options)).toEqual([
      'Torso (BODY): "SpeedDelta" no es una estadística principal válida. Opciones: HPAddedRatio, AttackAddedRatio, DefenceAddedRatio, CriticalChanceBase, CriticalDamageBase, HealRatioBase, StatusProbabilityBase',
    ]);
  });

  it('avisa si la ranura no tiene afijos sincronizados', () => {
    expect(validateMainStats({ BODY: ['SpeedDelta'] }, new Map())).toEqual([
      'No hay estadísticas principales sincronizadas para Torso (BODY): ejecuta POST /relics/sync',
    ]);
    expect(
      validateMainStats(
        { NECK: ['QuantumAddedRatio'] },
        new Map([['NECK', []]]),
      ),
    ).toEqual([
      'No hay estadísticas principales sincronizadas para Esfera (NECK): ejecuta POST /relics/sync',
    ]);
  });

  it('una opción inválida dentro de la lista da error con las opciones válidas', () => {
    expect(
      validateMainStats(
        { BODY: ['CriticalChanceBase', 'SpeedDelta'] },
        options,
      ),
    ).toEqual([
      'Torso (BODY): "SpeedDelta" no es una estadística principal válida. Opciones: HPAddedRatio, AttackAddedRatio, DefenceAddedRatio, CriticalChanceBase, CriticalDamageBase, HealRatioBase, StatusProbabilityBase',
    ]);
  });

  it('rechaza opciones repetidas', () => {
    expect(
      validateMainStats(
        { BODY: ['CriticalChanceBase', 'CriticalChanceBase'] },
        options,
      ),
    ).toEqual([
      'Torso (BODY): no puede repetir estadísticas principales (CriticalChanceBase)',
    ]);
  });

  it('rechaza más de 3 opciones', () => {
    expect(
      validateMainStats(
        {
          BODY: [
            'HPAddedRatio',
            'AttackAddedRatio',
            'DefenceAddedRatio',
            'CriticalChanceBase',
          ],
        },
        options,
      ),
    ).toEqual(['Torso (BODY): admite como máximo 3 estadísticas principales']);
  });

  it('un array vacío no da errores (sin recomendación)', () => {
    expect(validateMainStats({ BODY: [] }, options)).toEqual([]);
  });

  it('junta los errores de varias ranuras', () => {
    expect(
      validateMainStats(
        { FOOT: ['CriticalChanceBase'], OBJECT: ['SpeedDelta'] },
        options,
      ),
    ).toHaveLength(2);
  });
});

describe('calculateMainStats', () => {
  it('pone cabeza y manos de forma automática, sin selección', () => {
    const entries = calculate({});
    expect(entries.map((e) => e.slot)).toEqual(['HEAD', 'HAND']);
    expect(entries[0]).toEqual({
      slot: 'HEAD',
      options: [
        {
          type: 'HPDelta',
          name: 'PV',
          is_percent: false,
          value_at_15: 705.6,
          impact: {
            type: 'HPDelta',
            stat: 'hp',
            kind: 'flat',
            value: 705.6,
            percent: null,
            base: null,
            gained: 705.6,
            applies: true,
          },
        },
      ],
    });
    expect(entries[1].options).toHaveLength(1);
    expect(entries[1].options[0]).toMatchObject({
      type: 'AttackDelta',
      value_at_15: 352.8,
      impact: { kind: 'flat', gained: 352.8 },
    });
  });

  it('calcula ATQ% de la cuerda sobre personaje y cono', () => {
    const entry = optionOf(
      calculate({ OBJECT: ['AttackAddedRatio'] }),
      'OBJECT',
    );
    expect(entry).toEqual({
      type: 'AttackAddedRatio',
      name: 'ATQ',
      is_percent: true,
      value_at_15: 0.432,
      impact: {
        type: 'AttackAddedRatio',
        stat: 'atk',
        kind: 'percent_of_base',
        value: 0.432,
        percent: 43.2,
        base: 1222.45,
        gained: 528.1,
        applies: true,
      },
    });
  });

  it('calcula VEL plana en los pies', () => {
    const entry = optionOf(calculate({ FOOT: ['SpeedDelta'] }), 'FOOT');
    expect(entry?.value_at_15).toBe(25.032);
    expect(entry?.impact).toMatchObject({
      stat: 'spd',
      kind: 'flat',
      value: 25.032,
      gained: 25.03,
    });
  });

  it('marca si el daño elemental aplica al elemento del personaje', () => {
    const quantum = optionOf(
      calculate({ NECK: ['QuantumAddedRatio'] }),
      'NECK',
    );
    expect(quantum?.impact).toMatchObject({
      kind: 'element_damage',
      applies: true,
      percent: 38.88,
    });
    const fire = optionOf(calculate({ NECK: ['FireAddedRatio'] }), 'NECK');
    expect(fire?.impact).toMatchObject({ applies: false, percent: 38.88 });
  });

  it('calcula las estadísticas en puntos porcentuales', () => {
    const percentOf = (slot: 'BODY' | 'OBJECT', type: string) =>
      optionOf(calculate({ [slot]: [type] }), slot)?.impact.percent;

    expect(percentOf('BODY', 'CriticalChanceBase')).toBe(32.4);
    expect(percentOf('BODY', 'CriticalDamageBase')).toBe(64.8);
    expect(percentOf('BODY', 'DefenceAddedRatio')).toBe(54);
    expect(percentOf('BODY', 'HealRatioBase')).toBe(34.56);
    expect(percentOf('OBJECT', 'BreakDamageAddedRatioBase')).toBe(64.8);
    expect(percentOf('OBJECT', 'SPRatioBase')).toBe(19.44);
  });

  it('devuelve dos opciones del torso en el orden cargado', () => {
    const body = calculate({
      BODY: ['CriticalDamageBase', 'CriticalChanceBase'],
    }).find((e) => e.slot === 'BODY');
    expect(body?.options.map((o) => o.type)).toEqual([
      'CriticalDamageBase',
      'CriticalChanceBase',
    ]);
    expect(body?.options.map((o) => o.impact.percent)).toEqual([64.8, 32.4]);
  });

  it('descarta las opciones inexistentes y repetidas de una ranura', () => {
    const body = calculate({
      BODY: ['SpeedDelta', 'CriticalChanceBase', 'CriticalChanceBase'],
    }).find((e) => e.slot === 'BODY');
    expect(body?.options.map((o) => o.type)).toEqual(['CriticalChanceBase']);
  });

  it('respeta el orden de las ranuras y omite las no elegidas, vacías o inexistentes', () => {
    const entries = calculate({
      OBJECT: ['SPRatioBase'],
      BODY: ['CriticalChanceBase'],
      FOOT: ['FooBar'],
      NECK: [],
    });
    expect(entries.map((e) => e.slot)).toEqual([
      'HEAD',
      'HAND',
      'BODY',
      'OBJECT',
    ]);
  });

  it('omite cabeza y manos si no tienen exactamente una opción', () => {
    const multi = buildSlotOptions(
      new Map([
        ['HEAD', 53],
        ['HAND', 999],
      ]),
      AFFIXES,
    );
    expect(
      calculateMainStats({
        selected: {},
        options: multi,
        character: seele,
        lightConeStats: null,
      }),
    ).toEqual([]);
  });

  it('sin cono base solo cuenta la base del personaje', () => {
    const entry = calculateMainStats({
      selected: { OBJECT: ['AttackAddedRatio'] },
      options,
      character: seele,
      lightConeStats: null,
    }).find((e) => e.slot === 'OBJECT')?.options[0];
    expect(entry?.impact).toMatchObject({ base: 640.33, gained: 276.62 });
  });
});
