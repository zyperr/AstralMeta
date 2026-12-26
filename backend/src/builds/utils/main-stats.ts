import {
  MAIN_STAT_SLOTS,
  MAX_MAIN_STAT_OPTIONS,
  RELIC_SLOTS,
} from '../builds.constants.js';
import type { MainStatSlot, RelicSlot } from '../builds.constants.js';
import { calculateStatImpact } from './build-impact.js';
import type {
  BaseStats,
  LightConeBaseStats,
  StatImpact,
} from './build-impact.js';

/** Nivel al que se calculan las estadísticas principales. */
export const MAIN_STAT_LEVEL = 15;
/** Rareza de las reliquias que se toman como referencia. */
export const MAIN_STAT_RARITY = 5;

/** Estadística principal posible de una ranura (una fila de `relic_main_affixes`). */
export interface MainAffixOption {
  property: string;
  name: string;
  is_percent: boolean;
  base: number;
  step: number;
}

/** Forma mínima de una fila de `relic_main_affixes`. */
export interface MainAffixRow extends MainAffixOption {
  group_id: number;
  affix_id: number;
}

/** Forma mínima de una fila de `relics` para resolver el grupo de afijos por ranura. */
export interface RelicSlotRow {
  type: string;
  rarity: number;
  mainAffixId: number | null;
}

/** Una opción recomendada de una ranura, con su valor a +15 y su impacto. */
export interface MainStatOptionEntry {
  type: string;
  name: string;
  is_percent: boolean;
  value_at_15: number;
  impact: StatImpact;
}

/** Opciones recomendadas de una ranura, en orden de preferencia. */
export interface MainStatEntry {
  slot: RelicSlot;
  options: MainStatOptionEntry[];
}

export type SlotOptions = Map<RelicSlot, MainAffixOption[]>;
export type SelectedMainStats = Partial<Record<MainStatSlot, string[]>>;

const SLOT_LABELS: Record<RelicSlot, string> = {
  HEAD: 'Cabeza',
  HAND: 'Manos',
  BODY: 'Torso',
  FOOT: 'Pies',
  NECK: 'Esfera',
  OBJECT: 'Cuerda',
};

const RELIC_SLOT_SET: ReadonlySet<string> = new Set(RELIC_SLOTS);

function slotLabel(slot: RelicSlot): string {
  return `${SLOT_LABELS[slot]} (${slot})`;
}

/** Valor de una estadística principal a un nivel: `base + step × nivel`, a 6 decimales. */
export function mainStatValue(
  growth: { base: number; step: number },
  level: number = MAIN_STAT_LEVEL,
): number {
  return Math.round((growth.base + growth.step * level) * 1e6) / 1e6;
}

/**
 * Por ranura, el grupo de afijos usado por más piezas de esa rareza (en empate, el de menor id).
 * Ignora las piezas sin grupo y las de una ranura desconocida.
 */
export function resolveSlotGroups(
  relics: RelicSlotRow[],
  rarity: number = MAIN_STAT_RARITY,
): Map<RelicSlot, number> {
  const counts = new Map<RelicSlot, Map<number, number>>();

  for (const relic of relics) {
    if (relic.rarity !== rarity) continue;
    if (relic.mainAffixId === null || relic.mainAffixId === undefined) continue;
    if (!RELIC_SLOT_SET.has(relic.type)) continue;
    const slot = relic.type as RelicSlot;
    let groups = counts.get(slot);
    if (!groups) {
      groups = new Map();
      counts.set(slot, groups);
    }
    groups.set(relic.mainAffixId, (groups.get(relic.mainAffixId) ?? 0) + 1);
  }

  const result = new Map<RelicSlot, number>();
  for (const [slot, groups] of counts) {
    let best: { id: number; count: number } | null = null;
    for (const [id, count] of groups) {
      if (
        !best ||
        count > best.count ||
        (count === best.count && id < best.id)
      ) {
        best = { id, count };
      }
    }
    if (best) result.set(slot, best.id);
  }
  return result;
}

/** Opciones de estadística principal por ranura, ordenadas por id de afijo. */
export function buildSlotOptions(
  groups: Map<RelicSlot, number>,
  affixes: MainAffixRow[],
): SlotOptions {
  const options: SlotOptions = new Map();
  for (const [slot, groupId] of groups) {
    const rows = affixes
      .filter((affix) => affix.group_id === groupId)
      .sort((a, b) => a.affix_id - b.affix_id);
    options.set(
      slot,
      rows.map((row) => ({
        property: row.property,
        name: row.name,
        is_percent: row.is_percent,
        base: row.base,
        step: row.step,
      })),
    );
  }
  return options;
}

/** Errores (en español) de las principales cargadas que no existen en su ranura; vacía si está bien. */
export function validateMainStats(
  mainStats: SelectedMainStats,
  options: SlotOptions,
): string[] {
  const errors: string[] = [];
  for (const slot of MAIN_STAT_SLOTS) {
    const types = mainStats[slot];
    if (types === undefined || types.length === 0) continue;
    if (types.length > MAX_MAIN_STAT_OPTIONS) {
      errors.push(
        `${slotLabel(slot)}: admite como máximo ${MAX_MAIN_STAT_OPTIONS} estadísticas principales`,
      );
    }
    const repeated = [
      ...new Set(types.filter((type, index) => types.indexOf(type) !== index)),
    ];
    if (repeated.length > 0) {
      errors.push(
        `${slotLabel(slot)}: no puede repetir estadísticas principales (${repeated.join(', ')})`,
      );
    }
    const slotOptions = options.get(slot) ?? [];
    if (slotOptions.length === 0) {
      errors.push(
        `No hay estadísticas principales sincronizadas para ${slotLabel(slot)}: ejecuta POST /relics/sync`,
      );
      continue;
    }
    const valid = new Set(slotOptions.map((option) => option.property));
    for (const type of new Set(types)) {
      if (valid.has(type)) continue;
      errors.push(
        `${slotLabel(slot)}: "${type}" no es una estadística principal válida. Opciones: ${slotOptions
          .map((option) => option.property)
          .join(', ')}`,
      );
    }
  }
  return errors;
}

export interface CalculateMainStatsInput {
  selected: SelectedMainStats;
  options: SlotOptions;
  character: { element: string | null; stats: BaseStats | null };
  lightConeStats: LightConeBaseStats | null;
}

/**
 * Principales a +15 en orden de ranura. Cabeza y manos son automáticas (solo si tienen una única
 * opción); el resto, las opciones elegidas en el orden cargado que existan en su ranura. Las ranuras
 * sin opciones válidas no aparecen.
 */
export function calculateMainStats(
  input: CalculateMainStatsInput,
): MainStatEntry[] {
  const { selected, options, character, lightConeStats } = input;
  const entries: MainStatEntry[] = [];

  for (const slot of RELIC_SLOTS) {
    const slotOptions = options.get(slot) ?? [];
    let chosen: MainAffixOption[] = [];
    if (slot === 'HEAD' || slot === 'HAND') {
      if (slotOptions.length === 1) chosen = [slotOptions[0]];
    } else {
      const types = selected[slot] ?? [];
      for (const type of types) {
        const option = slotOptions.find(
          (candidate) => candidate.property === type,
        );
        if (option && !chosen.includes(option)) chosen.push(option);
      }
      chosen = chosen.slice(0, MAX_MAIN_STAT_OPTIONS);
    }
    if (chosen.length === 0) continue;

    entries.push({
      slot,
      options: chosen.map((option) => {
        const value = mainStatValue(option);
        return {
          type: option.property,
          name: option.name,
          is_percent: option.is_percent,
          value_at_15: value,
          impact: calculateStatImpact(option.property, value, {
            characterElement: character.element,
            characterStats: character.stats,
            lightConeStats,
          }),
        };
      }),
    });
  }
  return entries;
}
