/** Origen de un personaje o reliquia guardados (la US-15 suma `ocr`). */
export const PLAYER_DATA_SOURCES = ['enka', 'manual'] as const;
export type PlayerDataSource = (typeof PLAYER_DATA_SOURCES)[number];

/** Ranuras de reliquia; en Enka `type` 1-6 sigue este orden. */
export const RELIC_SLOTS = [
  'HEAD',
  'HAND',
  'BODY',
  'FOOT',
  'NECK',
  'OBJECT',
] as const;
export type RelicSlot = (typeof RELIC_SLOTS)[number];

/** Traza aprendida: `point_id` del catálogo `character_skill_trees`. */
export interface PlayerCharacterTrace {
  point_id: number;
  level: number;
}

/** Substat de una reliquia: valor = `base × count + step × steps` del catálogo. */
export interface PlayerRelicSubAffix {
  affix_id: number;
  count: number;
  steps: number;
}
