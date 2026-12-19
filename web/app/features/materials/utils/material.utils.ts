import {
  MATERIAL_GROUPS,
  MATERIAL_GROUP_LABEL,
  MATERIAL_RARITY_TEXT,
} from "../../../core/utils/material.meta";
import type {
  DomainType,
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
];

export const DOMAIN_LABEL: Record<DomainType, string> = {
  CALYX_GOLDEN: "Cáliz (oro)",
  CALYX_CRIMSON: "Cáliz (carmesí)",
  ECHO_OF_WAR: "Eco de la guerra",
  STAGNANT_SHADOW: "Sombra estancada",
  CAVERN: "Caverna de la corrosión",
};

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
