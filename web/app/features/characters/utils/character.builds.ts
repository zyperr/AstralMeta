import { ELEMENT_FROM_API, ELEMENTS, type ElementId } from "../../../core/utils/game.meta";
import type {
  BuildImpact,
  BuildLightCone,
  BuildMainStat,
  BuildMainStatOption,
  BuildSet,
  BuildSetPiece,
  CharacterBuilds,
  RelicSlot,
} from "../interfaces/character.interface";

const NUMBER_FORMAT = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

/** Espacio duro: evita que el "%" quede solo al cortar la línea. */
const NBSP = "\u00a0";

/** 146.69 → "146,69"; 1222.45 → "1222,45"; 6.9 → "6,9". */
export function formatNumber(n: number): string {
  return NUMBER_FORMAT.format(n);
}

/** Etiqueta en español de cada stat que puede traer un impacto calculado. */
export const BUILD_STAT_LABEL: Record<string, string> = {
  hp: "PV",
  atk: "ATQ",
  def: "DEF",
  spd: "VEL",
  crit_rate: "Prob. CRIT",
  crit_dmg: "Daño CRIT",
  break_effect: "Efecto de ruptura",
  energy_regen: "Recuperación de energía",
  outgoing_healing: "Curación realizada",
  effect_hit_rate: "Prob. de efecto",
  effect_res: "RES de efecto",
  elation_dmg: "Daño de Exultación",
};

export type ImpactStatus = "applies" | "not_applies" | "unknown";

export interface ImpactDescription {
  text: string;
  detail: string | null;
  status: ImpactStatus;
}

function statusOf(applies: boolean | null): ImpactStatus {
  if (applies === true) return "applies";
  if (applies === false) return "not_applies";
  return "unknown";
}

export const percentText = (percent: number) => `${formatNumber(percent)}${NBSP}%`;

/**
 * Describe un impacto calculado para mostrarlo. Devuelve null si no hay nada fiable que decir
 * (stat sin etiqueta, impacto desconocido o sin porcentaje): el componente solo muestra el texto del juego.
 */
export function describeImpact(
  impact: BuildImpact,
  characterElement: ElementId,
  characterName: string,
): ImpactDescription | null {
  const status = statusOf(impact.applies);

  if (impact.kind === "element_damage") {
    if (!impact.element || impact.percent === null) return null;
    const text = `+${percentText(impact.percent)} daño ${ELEMENTS[impact.element].label}`;
    const detail =
      status === "not_applies"
        ? `No aplica: ${characterName} es de ${ELEMENTS[characterElement].label}`
        : null;
    return { text, detail, status };
  }

  if (impact.kind === "flat") {
    const flatLabel = impact.stat ? BUILD_STAT_LABEL[impact.stat] : undefined;
    if (!flatLabel || impact.gained === null) return null;
    return { text: `+${formatNumber(impact.gained)} ${flatLabel}`, detail: null, status };
  }

  if (impact.kind !== "percent_of_base" && impact.kind !== "percent_points") return null;
  const label = impact.stat ? BUILD_STAT_LABEL[impact.stat] : undefined;
  if (!label || impact.percent === null) return null;

  if (impact.kind === "percent_of_base" && impact.gained !== null && impact.base !== null) {
    return {
      text: `+${formatNumber(impact.gained)} ${label}`,
      detail: `${percentText(impact.percent)} de ${formatNumber(impact.base)}`,
      status,
    };
  }

  return { text: `+${percentText(impact.percent)} ${label}`, detail: null, status };
}

/** Línea que explica sobre qué base se calcularon los bonus; null si no hay estadísticas del personaje. */
export function basisLine(builds: CharacterBuilds): string | null {
  if (!builds.hasCharacterStats) return null;
  const base = `Calculado sobre las estadísticas base a nivel ${builds.level}`;
  return builds.basisLightConeName
    ? `${base} con ${builds.basisLightConeName}.`
    : `${base}, sin cono de luz.`;
}

/** Etiqueta en español de cada ranura de reliquia u ornamento. */
export const RELIC_SLOT_LABEL: Record<RelicSlot, string> = {
  HEAD: "Cabeza",
  HAND: "Manos",
  BODY: "Torso",
  FOOT: "Pies",
  NECK: "Esfera",
  OBJECT: "Cuerda",
};

export interface SplitBuilds {
  primary: {
    lightCone: BuildLightCone | null;
    relicSet: BuildSet | null;
    planar: BuildSet | null;
  };
  alternatives: {
    lightCones: BuildLightCone[];
    relicSets: BuildSet[];
    planars: BuildSet[];
  };
}

/** Separa la build principal (el primero de cada lista, ya ordenada por la API) de las alternativas. */
export function splitPrimaryBuild(builds: CharacterBuilds): SplitBuilds {
  const [lightCone = null, ...lightCones] = builds.lightCones;
  const [relicSet = null, ...relicSets] = builds.relicSets;
  const [planar = null, ...planars] = builds.planars;
  return {
    primary: { lightCone, relicSet, planar },
    alternatives: { lightCones, relicSets, planars },
  };
}

/** Pieza del set en una ranura; null si el set no la trae. */
export function pieceFor(set: BuildSet | null, slot: RelicSlot): BuildSetPiece | null {
  return set?.pieces.find((piece) => piece.slot === slot) ?? null;
}

/** Abreviatura de cada estadística principal según su property del juego (para espacios chicos). */
export const MAIN_STAT_SHORT_LABEL: Record<string, string> = {
  HPDelta: "PV",
  HPAddedRatio: "PV",
  AttackDelta: "ATQ",
  AttackAddedRatio: "ATQ",
  DefenceDelta: "DEF",
  DefenceAddedRatio: "DEF",
  SpeedDelta: "VEL",
  CriticalChanceBase: "Prob. CRIT",
  CriticalDamageBase: "Daño CRIT",
  BreakDamageAddedRatioBase: "Ruptura",
  SPRatioBase: "Energía",
  HealRatioBase: "Curación",
  StatusProbabilityBase: "Acierto",
  StatusResistanceBase: "RES de efecto",
  ElationDamageAddedRatioBase: "Daño de Exultación",
};

const ELEMENT_DAMAGE_SUFFIX = "AddedRatio";

/** Abreviatura de la principal: por tipo ("Daño Cuántico" para <Elemento>AddedRatio) o, si no se conoce, su nombre. */
export function mainStatShortLabel(type: string, name = type): string {
  const known = MAIN_STAT_SHORT_LABEL[type];
  if (known) return known;
  if (type.endsWith(ELEMENT_DAMAGE_SUFFIX)) {
    const element = ELEMENT_FROM_API[type.slice(0, -ELEMENT_DAMAGE_SUFFIX.length)];
    if (element) return `Daño ${ELEMENTS[element].label}`;
  }
  return name;
}

/** Valor a +15: "32,4 %" si es porcentaje (fracción en la API), "705,6" si es plano. */
export function formatMainStatValue(option: BuildMainStatOption): string {
  return option.isPercent
    ? `${formatNumber(option.valueAt15 * 100)}${NBSP}%`
    : formatNumber(option.valueAt15);
}

/** Abreviaturas de las opciones de la ranura separadas por " / " ("Prob. CRIT / Daño CRIT"). */
export function mainStatOptionsLabel(stat: BuildMainStat): string {
  return stat.options.map((option) => mainStatShortLabel(option.type, option.name)).join(" / ");
}

/** Nombres completos con valor, como alternativas: "Prob. CRIT 32,4 % o Daño CRIT 64,8 %". */
export function mainStatOptionsDetail(stat: BuildMainStat): string {
  return stat.options.map((option) => `${option.name} ${formatMainStatValue(option)}`).join(" o ");
}

/** Principal recomendada de la ranura; null si no hay. */
export function mainStatFor(
  source: CharacterBuilds | BuildMainStat[],
  slot: RelicSlot,
): BuildMainStat | null {
  const list = Array.isArray(source) ? source : source.mainStats;
  return list.find((stat) => stat.slot === slot) ?? null;
}
