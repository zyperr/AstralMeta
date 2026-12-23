/** Tipos de recomendación: cono de luz, set de reliquias de caverna u ornamento planetario. */
export const BUILD_KINDS = ['light_cone', 'relic_set', 'planar'] as const;
export type BuildKind = (typeof BUILD_KINDS)[number];

/** Prioridades de mejor a peor. */
export const BUILD_PRIORITIES = ['S', 'A', 'B'] as const;
export type BuildPriority = (typeof BUILD_PRIORITIES)[number];

/** Ranuras de reliquias en el orden en que se dibujan: 4 de caverna y 2 del ornamento planetario. */
export const RELIC_SLOTS = [
  'HEAD',
  'HAND',
  'BODY',
  'FOOT',
  'NECK',
  'OBJECT',
] as const;
export type RelicSlot = (typeof RELIC_SLOTS)[number];

/** Ranuras con estadística principal elegible (cabeza y manos tienen una fija). */
export const MAIN_STAT_SLOTS = ['BODY', 'FOOT', 'NECK', 'OBJECT'] as const;
export type MainStatSlot = (typeof MAIN_STAT_SLOTS)[number];

/** Máximo de estadísticas principales recomendadas (alternativas equivalentes) por ranura. */
export const MAX_MAIN_STAT_OPTIONS = 3;
