import { ELEMENT_FROM_API, ELEMENTS } from "./game.meta";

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
