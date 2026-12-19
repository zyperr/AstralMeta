import type {
  DimbreathFarmConfigRow,
  DimbreathStageRow,
} from '../../interfaces/api_interfaces/dimbreath.interfaces.js';
import type { DomainStage } from '../entities/domain-stage.entity.js';
import type { FarmDomain } from './domain-parsers.js';

export interface FarmConfigEntry {
  staminaCost: number | null;
  stageIds: number[];
}

export interface DomainStageData {
  difficulty: number;
  worldLevel: number;
  enemyLevel: number | null;
  staminaCost: number | null;
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Clave del índice de configuración: `${MappingInfoID}:${WorldLevel}`. */
export const farmConfigKey = (mappingInfoId: number, worldLevel: number) =>
  `${mappingInfoId}:${worldLevel}`;

/**
 * Índice StageID -> Level de StageConfig.json. Descarta filas sin StageID o sin Level numéricos.
 * Devuelve un mapa vacío si la entrada no es un array.
 */
export function buildStageLevelIndex(rows: unknown): Map<number, number> {
  const levels = new Map<number, number>();
  if (!Array.isArray(rows)) return levels;
  for (const row of rows as Partial<DimbreathStageRow>[]) {
    if (row && isNumber(row.StageID) && isNumber(row.Level)) {
      levels.set(row.StageID, row.Level);
    }
  }
  return levels;
}

/**
 * Índice de CocoonConfig.json / FarmElementConfig.json por `${MappingInfoID}:${WorldLevel}`
 * (WorldLevel ausente = 0). Los stages salen de StageIDList si no está vacío; si lo está, de [StageID].
 * Se pueden pasar varios archivos con `indexFarmConfigs(a, b)`: las claves no se pisan entre sí
 * porque cada MappingInfoID vive en un solo archivo.
 */
export function indexFarmConfigs(
  ...sources: unknown[]
): Map<string, FarmConfigEntry> {
  const index = new Map<string, FarmConfigEntry>();
  for (const rows of sources) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows as Partial<DimbreathFarmConfigRow>[]) {
      if (!row || !isNumber(row.MappingInfoID)) continue;
      const list = Array.isArray(row.StageIDList)
        ? row.StageIDList.filter(isNumber)
        : [];
      const stageIds =
        list.length > 0 ? list : isNumber(row.StageID) ? [row.StageID] : [];
      index.set(farmConfigKey(row.MappingInfoID, row.WorldLevel ?? 0), {
        staminaCost: isNumber(row.StaminaCost) ? row.StaminaCost : null,
        stageIds,
      });
    }
  }
  return index;
}

/**
 * Dificultades de un dominio. Solo cuentan los WorldLevel del dominio con ítems de recompensa
 * (los demás no se ofrecen en el juego), en orden ascendente: la dificultad es su posición 1..N.
 * El nivel del enemigo es el máximo Level de los stages de la configuración (null si ninguno
 * figura en StageConfig); el costo sale de la misma fila (null si no hay fila).
 */
export function buildDomainStages(
  domain: FarmDomain,
  configIndex: Map<string, FarmConfigEntry>,
  stageLevels: Map<number, number>,
): DomainStageData[] {
  const worldLevels = [
    ...new Set(
      domain.levels
        .filter((level) => level.itemIds.length > 0)
        .map((level) => level.worldLevel),
    ),
  ].sort((a, b) => a - b);

  return worldLevels.map((worldLevel, position) => {
    const config = configIndex.get(farmConfigKey(domain.id, worldLevel));
    const known = (config?.stageIds ?? [])
      .map((stageId) => stageLevels.get(stageId))
      .filter(isNumber);
    return {
      difficulty: position + 1,
      worldLevel,
      enemyLevel: known.length > 0 ? Math.max(...known) : null,
      staminaCost: config?.staminaCost ?? null,
    };
  });
}

/** Forma pública de una dificultad de dominio (compartida con GET /items/:id). */
export function toStageView(row: DomainStage) {
  return {
    difficulty: row.difficulty,
    worldLevel: row.world_level,
    enemyLevel: row.enemy_level,
    staminaCost: row.stamina_cost,
  };
}
