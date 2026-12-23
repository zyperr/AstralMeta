import { describe, expect, it } from 'vitest';
import {
  calculateBonusImpact,
  calculateStatImpact,
  characterStatsAt80,
  lightConeStatsAt80,
  statAtLevel,
  type BaseStats,
  type LightConeBaseStats,
} from './build-impact.js';

const SEELE_PROMOTION_6 = {
  ascension_level: 6,
  hp_base: 430.848,
  hp_step: 6.336,
  atk_base: 296.208,
  atk_step: 4.356,
  def_base: 168.3,
  def_step: 2.475,
  spd_base: 115,
  spd_step: 0,
};

const SEELE: BaseStats = {
  hp: 931.392,
  atk: 640.332,
  def: 363.825,
  spd: 115,
};

const EN_LA_NOCHE: LightConeBaseStats = {
  hp: 1058.4,
  atk: 582.12,
  def: 463.05,
};

describe('statAtLevel', () => {
  it('usa base + step * (nivel - 1) y por defecto nivel 80', () => {
    expect(statAtLevel({ base: 100, step: 2 })).toBe(100 + 2 * 79);
    expect(statAtLevel({ base: 100, step: 2 }, 1)).toBe(100);
    expect(statAtLevel({ base: 100, step: 2 }, 20)).toBe(138);
  });
});

describe('characterStatsAt80', () => {
  it('calcula los stats de Seele con la promoción 6', () => {
    const stats = characterStatsAt80([
      { ...SEELE_PROMOTION_6, ascension_level: 5, atk_base: 1 },
      SEELE_PROMOTION_6,
    ]);

    expect(stats).not.toBeNull();
    expect(stats!.atk).toBeCloseTo(640.332, 3);
    expect(stats!.spd).toBe(115);
    expect(stats!.hp).toBeCloseTo(931.392, 3);
    expect(stats!.def).toBeCloseTo(363.825, 3);
  });

  it('devuelve null si no hay ascensión 6', () => {
    expect(
      characterStatsAt80([{ ...SEELE_PROMOTION_6, ascension_level: 5 }]),
    ).toBeNull();
    expect(characterStatsAt80([])).toBeNull();
  });
});

describe('lightConeStatsAt80', () => {
  it('usa el último elemento de values (En la noche)', () => {
    const stats = lightConeStatsAt80({
      id: 23001,
      values: [
        {
          hp: { base: 1, step: 1 },
          atk: { base: 1, step: 1 },
          def: { base: 1, step: 1 },
        },
        {
          hp: { base: 489.6, step: 7.2 },
          atk: { base: 269.28, step: 3.96 },
          def: { base: 214.2, step: 3.15 },
        },
      ],
    });

    expect(stats).not.toBeNull();
    expect(stats!.hp).toBeCloseTo(1058.4, 3);
    expect(stats!.atk).toBeCloseTo(582.12, 3);
    expect(stats!.def).toBeCloseTo(463.05, 3);
  });

  it('devuelve null con formas inválidas sin lanzar', () => {
    expect(lightConeStatsAt80({})).toBeNull();
    expect(lightConeStatsAt80(null)).toBeNull();
    expect(lightConeStatsAt80(undefined)).toBeNull();
    expect(lightConeStatsAt80('texto')).toBeNull();
    expect(lightConeStatsAt80({ values: [] })).toBeNull();
    expect(
      lightConeStatsAt80({ values: [{ hp: { base: 1, step: 1 } }] }),
    ).toBeNull();
    expect(lightConeStatsAt80({ values: [null] })).toBeNull();
  });
});

describe('calculateBonusImpact', () => {
  it('calcula el ATQ % sobre la base del personaje más el cono', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'AttackAddedRatio', value: 0.12 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
      lightConeStats: EN_LA_NOCHE,
    });

    expect(impact).toMatchObject({
      type: 'AttackAddedRatio',
      stat: 'atk',
      kind: 'percent_of_base',
      value: 0.12,
      percent: 12,
      base: 1222.45,
      gained: 146.69,
      applies: true,
    });
  });

  it('usa solo la base del personaje si no hay cono', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'AttackAddedRatio', value: 0.12 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impact.base).toBe(640.33);
    expect(impact.gained).toBe(76.84);
    expect(impact.percent).toBe(12);
  });

  it('suma PV y DEF % con la base del cono', () => {
    const [hp, def] = calculateBonusImpact({
      properties: [
        { type: 'HPAddedRatio', value: 0.1 },
        { type: 'DefenceAddedRatio', value: 0.15 },
      ],
      characterElement: null,
      characterStats: SEELE,
      lightConeStats: EN_LA_NOCHE,
    });

    expect(hp.stat).toBe('hp');
    expect(hp.base).toBe(1989.79);
    expect(hp.gained).toBe(198.98);
    expect(def.stat).toBe('def');
    expect(def.base).toBe(826.88);
    expect(def.gained).toBe(124.03);
  });

  it('la VEL % usa solo la VEL base del personaje aunque venga cono', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'SpeedAddedRatio', value: 0.06 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
      lightConeStats: EN_LA_NOCHE,
    });

    expect(impact).toMatchObject({
      stat: 'spd',
      kind: 'percent_of_base',
      base: 115,
      gained: 6.9,
      percent: 6,
    });
  });

  it('los puntos porcentuales solo informan el porcentaje', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'CriticalChanceBase', value: 0.08 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impact).toMatchObject({
      type: 'CriticalChanceBase',
      stat: 'crit_rate',
      kind: 'percent_points',
      percent: 8,
      base: null,
      gained: null,
      applies: true,
    });
  });

  it('reconoce el resto de estadísticas en puntos porcentuales', () => {
    const impacts = calculateBonusImpact({
      properties: [
        { type: 'CriticalDamageBase', value: 0.16 },
        { type: 'BreakDamageAddedRatioBase', value: 0.16 },
        { type: 'SPRatioBase', value: 0.05 },
        { type: 'HealRatioBase', value: 0.1 },
        { type: 'StatusProbabilityBase', value: 0.1 },
        { type: 'StatusResistanceBase', value: 0.1 },
        { type: 'ElationDamageAddedRatioBase', value: 0.1 },
      ],
      characterElement: null,
      characterStats: null,
    });

    expect(impacts.map((i) => i.stat)).toEqual([
      'crit_dmg',
      'break_effect',
      'energy_regen',
      'outgoing_healing',
      'effect_hit_rate',
      'effect_res',
      'elation_dmg',
    ]);
    expect(impacts.every((i) => i.kind === 'percent_points')).toBe(true);
  });

  it('el daño elemental aplica si coincide con el elemento del personaje', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'QuantumAddedRatio', value: 0.1 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impact).toMatchObject({
      stat: 'quantum_dmg',
      kind: 'element_damage',
      element: 'Quantum',
      percent: 10,
      base: null,
      gained: null,
      applies: true,
    });
  });

  it('el daño elemental de otro elemento queda en el resultado con applies false', () => {
    const impacts = calculateBonusImpact({
      properties: [{ type: 'FireAddedRatio', value: 0.1 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toMatchObject({
      stat: 'fire_dmg',
      kind: 'element_damage',
      element: 'Fire',
      applies: false,
    });
  });

  it('el daño elemental con elemento desconocido del personaje da applies null', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'IceAddedRatio', value: 0.1 }],
      characterElement: null,
      characterStats: SEELE,
    });

    expect(impact.applies).toBeNull();
    expect(impact.stat).toBe('ice_dmg');
  });

  it('un tipo desconocido se devuelve como unknown sin lanzar', () => {
    const impacts = calculateBonusImpact({
      properties: [{ type: 'FooBarRatio', value: 0.05 }],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impacts).toEqual([
      {
        type: 'FooBarRatio',
        stat: null,
        kind: 'unknown',
        value: 0.05,
        percent: null,
        base: null,
        gained: null,
        applies: null,
      },
    ]);
  });

  it('filtra las entradas con value no numérico o no finito', () => {
    const impacts = calculateBonusImpact({
      properties: [
        { type: 'AttackAddedRatio', value: 'x' },
        { type: 'AttackAddedRatio', value: Number.NaN },
        { type: 'AttackAddedRatio', value: Number.POSITIVE_INFINITY },
        null,
        { type: 'CriticalChanceBase', value: 0.08 },
      ] as never,
      characterElement: null,
      characterStats: SEELE,
    });

    expect(impacts.map((i) => i.type)).toEqual(['CriticalChanceBase']);
  });

  it('sin stats del personaje deja base y gained en null pero calcula percent', () => {
    const [impact] = calculateBonusImpact({
      properties: [{ type: 'AttackAddedRatio', value: 0.12 }],
      characterElement: 'Quantum',
      characterStats: null,
      lightConeStats: EN_LA_NOCHE,
    });

    expect(impact.percent).toBe(12);
    expect(impact.base).toBeNull();
    expect(impact.gained).toBeNull();
  });

  it('conserva el orden de las propiedades', () => {
    const impacts = calculateBonusImpact({
      properties: [
        { type: 'CriticalDamageBase', value: 0.16 },
        { type: 'AttackAddedRatio', value: 0.12 },
        { type: 'FooBarRatio', value: 1 },
        { type: 'SpeedAddedRatio', value: 0.06 },
      ],
      characterElement: 'Quantum',
      characterStats: SEELE,
    });

    expect(impacts.map((i) => i.type)).toEqual([
      'CriticalDamageBase',
      'AttackAddedRatio',
      'FooBarRatio',
      'SpeedAddedRatio',
    ]);
  });

  it('con una lista de propiedades vacía devuelve una lista vacía', () => {
    expect(
      calculateBonusImpact({
        properties: [],
        characterElement: null,
        characterStats: null,
      }),
    ).toEqual([]);
  });
});

describe('calculateStatImpact', () => {
  const input = {
    characterElement: 'Quantum',
    characterStats: SEELE,
    lightConeStats: EN_LA_NOCHE,
  };

  it('los bonus planos suman su valor tal cual', () => {
    expect(calculateStatImpact('HPDelta', 705.6, input)).toEqual({
      type: 'HPDelta',
      stat: 'hp',
      kind: 'flat',
      value: 705.6,
      percent: null,
      base: null,
      gained: 705.6,
      applies: true,
    });
    expect(calculateStatImpact('AttackDelta', 352.8, input)).toMatchObject({
      stat: 'atk',
      kind: 'flat',
      gained: 352.8,
    });
    expect(calculateStatImpact('DefenceDelta', 10.126, input)).toMatchObject({
      stat: 'def',
      kind: 'flat',
      gained: 10.13,
    });
    expect(calculateStatImpact('SpeedDelta', 25.032, input)).toMatchObject({
      stat: 'spd',
      kind: 'flat',
      value: 25.032,
      gained: 25.03,
    });
  });

  it('los planos no dependen del personaje', () => {
    expect(
      calculateStatImpact('HPDelta', 705.6, {
        characterElement: null,
        characterStats: null,
      }),
    ).toMatchObject({ kind: 'flat', gained: 705.6, applies: true });
  });

  it('reutiliza el cálculo porcentual sobre personaje y cono', () => {
    expect(calculateStatImpact('AttackAddedRatio', 0.432, input)).toMatchObject(
      { kind: 'percent_of_base', percent: 43.2, base: 1222.45, gained: 528.1 },
    );
  });
});
