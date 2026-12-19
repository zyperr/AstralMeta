/**
 * Subtipos de ítem (`items.subType`) que forman parte de la progresión de personajes
 * y equipo: rangos de ascensión, drops de enemigos, rastros, materiales de creación y EXP.
 */
export const PROGRESSION_SUBTYPES = [
  'AvatarRank',
  'CommonMonsterDrop',
  'TracePath',
  'WeeklyMonsterDrop',
  'ComposeMaterial',
  'AvatarExp',
  'EquipmentExp',
  'RelicExp',
] as const;

export type ProgressionSubtype = (typeof PROGRESSION_SUBTYPES)[number];
