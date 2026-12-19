import type {
  DomainType,
  MaterialGroup,
  MaterialRarity,
} from "../interfaces/material.interface";

export const GROUP_ORDER: readonly MaterialGroup[] = [
  "AvatarRank",
  "CommonMonsterDrop",
  "TracePath",
  "WeeklyMonsterDrop",
  "ComposeMaterial",
  "AvatarExp",
  "EquipmentExp",
  "RelicExp",
];

export const GROUP_LABEL: Record<MaterialGroup, string> = {
  AvatarRank: "Material de jefe (ascensión)",
  CommonMonsterDrop: "Drop de enemigos",
  TracePath: "Material de rastros",
  WeeklyMonsterDrop: "Jefe semanal",
  ComposeMaterial: "Sintetizable",
  AvatarExp: "EXP de personaje",
  EquipmentExp: "EXP de cono de luz",
  RelicExp: "EXP de reliquia",
};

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

/** Color del texto por rareza. 2★ y 1★ usan `mute`: la paleta no tiene token para verde ni gris. */
export const RARITY_TEXT: Record<MaterialRarity, string> = {
  5: "text-gold",
  4: "text-amethyst",
  3: "text-azure",
  2: "text-mute",
  1: "text-mute",
};

/** Texto del rango de Nivel de Equilibrio en que está disponible un dominio. */
export function worldLevelLabel(min: number, max: number | null): string {
  if (max === null) return min === 0 ? "Todos los niveles" : `Desde Equilibrio ${min}`;
  if (min === max) return `Equilibrio ${min}`;
  return `Equilibrio ${min}–${max}`;
}
