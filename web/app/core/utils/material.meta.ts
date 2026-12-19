/** Los materiales tienen rareza de 1 a 5 (`Rarity` de game.meta solo cubre 3 a 5). */
export type MaterialRarity = 1 | 2 | 3 | 4 | 5;

/** Subtipos de ítem que forman el catálogo de progresión (los que devuelve GET /items/materials). */
export type MaterialGroup =
  | "AvatarRank"
  | "CommonMonsterDrop"
  | "TracePath"
  | "WeeklyMonsterDrop"
  | "ComposeMaterial"
  | "AvatarExp"
  | "EquipmentExp"
  | "RelicExp";

/** Grupos de materiales en el orden en que se muestran. */
export const MATERIAL_GROUPS: readonly MaterialGroup[] = [
  "AvatarRank",
  "CommonMonsterDrop",
  "TracePath",
  "WeeklyMonsterDrop",
  "ComposeMaterial",
  "AvatarExp",
  "EquipmentExp",
  "RelicExp",
];

export const MATERIAL_GROUP_LABEL: Record<MaterialGroup, string> = {
  AvatarRank: "Material de jefe (ascensión)",
  CommonMonsterDrop: "Drop de enemigos",
  TracePath: "Material de rastros",
  WeeklyMonsterDrop: "Jefe semanal",
  ComposeMaterial: "Sintetizable",
  AvatarExp: "EXP de personaje",
  EquipmentExp: "EXP de cono de luz",
  RelicExp: "EXP de reliquia",
};

/** Color del texto por rareza. 2★ y 1★ usan `mute`: la paleta no tiene token para verde ni gris. */
export const MATERIAL_RARITY_TEXT: Record<MaterialRarity, string> = {
  5: "text-gold",
  4: "text-amethyst",
  3: "text-azure",
  2: "text-mute",
  1: "text-mute",
};
