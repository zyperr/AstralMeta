export const MAX_LEVEL = 80;

export interface StatGrowth {
  base: number;
  step: number;
}

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface LightConeBaseStats {
  hp: number;
  atk: number;
  def: number;
}

export interface BonusProperty {
  type: string;
  value: number;
}

export type ImpactKind =
  | 'percent_of_base'
  | 'percent_points'
  | 'element_damage'
  | 'flat'
  | 'unknown';

export interface StatImpact {
  type: string;
  stat: string | null;
  kind: ImpactKind;
  value: number;
  percent: number | null;
  base: number | null;
  gained: number | null;
  applies: boolean | null;
  element?: string;
}

export interface BonusImpactInput {
  properties: BonusProperty[];
  characterElement: string | null;
  characterStats: BaseStats | null;
  lightConeStats?: LightConeBaseStats | null;
}

interface CharacterPromotion {
  ascension_level: number;
  hp_base: number;
  hp_step: number;
  atk_base: number;
  atk_step: number;
  def_base: number;
  def_step: number;
  spd_base: number;
  spd_step: number;
}

const MAX_ASCENSION_LEVEL = 6;

const ELEMENTS = [
  'Physical',
  'Fire',
  'Ice',
  'Thunder',
  'Wind',
  'Quantum',
  'Imaginary',
] as const;

type PercentOfBaseStat = 'atk' | 'hp' | 'def' | 'spd';

const PERCENT_OF_BASE: Record<string, PercentOfBaseStat> = {
  AttackAddedRatio: 'atk',
  HPAddedRatio: 'hp',
  DefenceAddedRatio: 'def',
  SpeedAddedRatio: 'spd',
};

/** Bonus planos (p. ej. la principal de cabeza y manos): suman su valor tal cual a la estadística. */
const FLAT: Record<string, PercentOfBaseStat> = {
  HPDelta: 'hp',
  AttackDelta: 'atk',
  DefenceDelta: 'def',
  SpeedDelta: 'spd',
};

const PERCENT_POINTS: Record<string, string> = {
  CriticalChanceBase: 'crit_rate',
  CriticalDamageBase: 'crit_dmg',
  BreakDamageAddedRatioBase: 'break_effect',
  SPRatioBase: 'energy_regen',
  HealRatioBase: 'outgoing_healing',
  StatusProbabilityBase: 'effect_hit_rate',
  StatusResistanceBase: 'effect_res',
  ElationDamageAddedRatioBase: 'elation_dmg',
};

const ELEMENT_BY_TYPE: Record<string, string> = Object.fromEntries(
  ELEMENTS.map((element) => [`${element}AddedRatio`, element]),
);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function statAtLevel(
  growth: StatGrowth,
  level: number = MAX_LEVEL,
): number {
  return growth.base + growth.step * (level - 1);
}

export function characterStatsAt80(
  promotions: CharacterPromotion[],
): BaseStats | null {
  if (!Array.isArray(promotions)) return null;
  const promotion = promotions.find(
    (p) => p?.ascension_level === MAX_ASCENSION_LEVEL,
  );
  if (!promotion) return null;

  return {
    hp: statAtLevel({ base: promotion.hp_base, step: promotion.hp_step }),
    atk: statAtLevel({ base: promotion.atk_base, step: promotion.atk_step }),
    def: statAtLevel({ base: promotion.def_base, step: promotion.def_step }),
    spd: statAtLevel({ base: promotion.spd_base, step: promotion.spd_step }),
  };
}

function readGrowth(value: unknown): StatGrowth | null {
  if (!isRecord(value)) return null;
  if (!isFiniteNumber(value.base) || !isFiniteNumber(value.step)) return null;
  return { base: value.base, step: value.step };
}

export function lightConeStatsAt80(
  promotions: unknown,
): LightConeBaseStats | null {
  if (!isRecord(promotions) || !Array.isArray(promotions.values)) return null;
  const last: unknown = promotions.values[promotions.values.length - 1];
  if (!isRecord(last)) return null;

  const hp = readGrowth(last.hp);
  const atk = readGrowth(last.atk);
  const def = readGrowth(last.def);
  if (!hp || !atk || !def) return null;

  return {
    hp: statAtLevel(hp),
    atk: statAtLevel(atk),
    def: statAtLevel(def),
  };
}

function baseFor(
  stat: PercentOfBaseStat,
  characterStats: BaseStats | null,
  lightConeStats: LightConeBaseStats | null | undefined,
): number | null {
  if (!characterStats) return null;
  if (stat === 'spd') return characterStats.spd;
  return characterStats[stat] + (lightConeStats?.[stat] ?? 0);
}

function impactOf(
  type: string,
  value: number,
  input: BonusImpactInput,
): StatImpact {
  const percent = round2(value * 100);

  const flatStat = FLAT[type];
  if (flatStat) {
    return {
      type,
      stat: flatStat,
      kind: 'flat',
      value,
      percent: null,
      base: null,
      gained: round2(value),
      applies: true,
    };
  }

  const baseStat = PERCENT_OF_BASE[type];
  if (baseStat) {
    const base = baseFor(baseStat, input.characterStats, input.lightConeStats);
    return {
      type,
      stat: baseStat,
      kind: 'percent_of_base',
      value,
      percent,
      base: base === null ? null : round2(base),
      gained: base === null ? null : round2(value * base),
      applies: true,
    };
  }

  const pointsStat = PERCENT_POINTS[type];
  if (pointsStat) {
    return {
      type,
      stat: pointsStat,
      kind: 'percent_points',
      value,
      percent,
      base: null,
      gained: null,
      applies: true,
    };
  }

  const element = ELEMENT_BY_TYPE[type];
  if (element) {
    const characterElement = input.characterElement;
    return {
      type,
      stat: `${element.toLowerCase()}_dmg`,
      kind: 'element_damage',
      value,
      percent,
      base: null,
      gained: null,
      applies:
        characterElement === null
          ? null
          : characterElement.toLowerCase() === element.toLowerCase(),
      element,
    };
  }

  return {
    type,
    stat: null,
    kind: 'unknown',
    value,
    percent: null,
    base: null,
    gained: null,
    applies: null,
  };
}

/** Impacto de una única propiedad (tipo y valor) sobre el personaje y el cono base. */
export function calculateStatImpact(
  type: string,
  value: number,
  input: Omit<BonusImpactInput, 'properties'>,
): StatImpact {
  return impactOf(type, value, { ...input, properties: [] });
}

export function calculateBonusImpact(input: BonusImpactInput): StatImpact[] {
  if (!Array.isArray(input?.properties)) return [];

  const impacts: StatImpact[] = [];
  for (const property of input.properties as unknown[]) {
    if (!isRecord(property) || !isFiniteNumber(property.value)) continue;
    const type =
      typeof property.type === 'string' ? property.type : String(property.type);
    impacts.push(impactOf(type, property.value, input));
  }
  return impacts;
}
