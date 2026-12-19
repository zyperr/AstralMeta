import {
  MATERIAL_GROUPS,
  MATERIAL_GROUP_LABEL,
  MATERIAL_RARITY_TEXT,
} from "../../../core/utils/material.meta";
import type {
  DomainStage,
  DomainType,
  EnemyRank,
  MaterialGroup,
  MaterialRarity,
} from "../interfaces/material.interface";

export const GROUP_ORDER = MATERIAL_GROUPS;

export const GROUP_LABEL = MATERIAL_GROUP_LABEL;

/** Valor del parámetro ?grupo= de la URL. */
export const GROUP_SLUG: Record<MaterialGroup, string> = {
  AvatarRank: "avatar-rank",
  CommonMonsterDrop: "common-monster-drop",
  TracePath: "trace-path",
  WeeklyMonsterDrop: "weekly-monster-drop",
  ComposeMaterial: "compose-material",
  AvatarExp: "avatar-exp",
  EquipmentExp: "equipment-exp",
  RelicExp: "relic-exp",
};

export const DOMAIN_ORDER: readonly DomainType[] = [
  "CALYX_GOLDEN",
  "CALYX_CRIMSON",
  "ECHO_OF_WAR",
  "STAGNANT_SHADOW",
  "CAVERN",
  "SIMULATED_UNIVERSE",
];

/**
 * Tipos de dominio cuyo rango de Nivel de Equilibrio no es un dato real (el backend manda
 * 0 / null), así que la tarjeta no lo muestra.
 */
export const DOMAINS_WITHOUT_WORLD_LEVEL: readonly DomainType[] = ["SIMULATED_UNIVERSE"];

export const DOMAIN_LABEL: Record<DomainType, string> = {
  CALYX_GOLDEN: "Cáliz (oro)",
  CALYX_CRIMSON: "Cáliz (carmesí)",
  ECHO_OF_WAR: "Eco de la guerra",
  STAGNANT_SHADOW: "Sombra estancada",
  CAVERN: "Caverna de la corrosión",
  SIMULATED_UNIVERSE: "Universo Simulado",
};

/**
 * Nombre del dominio sin el prefijo del tipo ("Cáliz (oro): Flor de éter" -> "Flor de éter"),
 * porque el grupo ya lo dice. Sin prefijo (o si no queda nada después) devuelve el nombre tal cual.
 */
export function domainShortName(name: string): string {
  const index = name.indexOf(": ");
  if (index === -1) return name;
  const short = name.slice(index + 2).trim();
  return short === "" ? name : short;
}

/** Rarezas de mayor a menor, para los filtros. */
export const RARITY_ORDER: readonly MaterialRarity[] = [5, 4, 3, 2, 1];

/** Color del texto por rareza. */
export const RARITY_TEXT = MATERIAL_RARITY_TEXT;

/** Texto del rango de Nivel de Equilibrio en que está disponible un dominio. */
export function worldLevelLabel(min: number, max: number | null): string {
  if (max === null) return min === 0 ? "Todos los niveles" : `Desde Equilibrio ${min}`;
  if (min === max) return `Equilibrio ${min}`;
  return `Equilibrio ${min}–${max}`;
}

/** Etiqueta del rango del enemigo; null si es un enemigo normal (no se muestra). */
export const ENEMY_RANK_LABEL: Record<EnemyRank, string | null> = {
  NORMAL: null,
  ELITE: "Élite",
  BOSS: "Jefe",
  BIG_BOSS: "Gran jefe",
};

/** Mayor rango primero. */
export const ENEMY_RANK_ORDER: readonly EnemyRank[] = ["BIG_BOSS", "BOSS", "ELITE", "NORMAL"];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** Número romano de 1 a 10; fuera de ese rango devuelve el número tal cual. */
export function toRoman(n: number): string {
  return Number.isInteger(n) && n >= 1 && n <= ROMAN.length ? ROMAN[n - 1] : String(n);
}

/** Índice de la primera dificultad donde cae el material, o 0 si no hay ninguna. */
export function defaultStageIndex(stages: DomainStage[]): number {
  const index = stages.findIndex((stage) => stage.dropsMaterial);
  return index === -1 ? 0 : index;
}

/**
 * Texto de las dificultades donde cae el material. Devuelve null si cae en todas
 * (o en ninguna, porque entonces no hay nada fiable que decir).
 */
export function availabilityLabel(stages: DomainStage[]): string | null {
  const first = stages.findIndex((stage) => stage.dropsMaterial);
  if (first === -1) return null;
  const last = stages.map((stage) => stage.dropsMaterial).lastIndexOf(true);
  const from = toRoman(stages[first].difficulty);
  const to = toRoman(stages[last].difficulty);

  if (first === 0 && last === stages.length - 1) return null;
  if (first === last) return `Disponible solo en la dificultad ${from}`;
  if (first === 0) return `Disponible hasta la dificultad ${to}`;
  if (last === stages.length - 1) return `Disponible desde la dificultad ${from}`;
  return `Disponible en las dificultades ${from}–${to}`;
}

/**
 * Texto de los mundos del Universo Simulado ("Mundo 9", "Mundos 3, 9", "Mundos 1–3, 6, 8").
 * Los tramos de 3 o más mundos consecutivos se abrevian con guion largo; de dos van con coma.
 * Sin mundos devuelve "".
 */
export function worldsLabel(worlds: number[]): string {
  const sorted = [...new Set(worlds)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return `Mundo ${sorted[0]}`;

  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let end = i;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end++;
    if (end - i >= 2) parts.push(`${sorted[i]}–${sorted[end]}`);
    else for (let k = i; k <= end; k++) parts.push(String(sorted[k]));
    i = end + 1;
  }
  return `Mundos ${parts.join(", ")}`;
}
