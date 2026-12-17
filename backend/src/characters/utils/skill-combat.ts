import type { DimbreathSkillRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

export interface SkillCombatData {
  energy_gain: number | null;
  break_main: number | null;
  break_all: number | null;
  break_adjacent: number | null;
  sp_cost: number | null;
  sp_gain: number | null;
}

export const EMPTY_SKILL_COMBAT: SkillCombatData = {
  energy_gain: null,
  break_main: null,
  break_all: null,
  break_adjacent: null,
  sp_cost: null,
  sp_gain: null,
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Los valores de la fuente están multiplicados por 3 respecto a lo que muestra el juego. */
function toBreak(row: DimbreathSkillRow, index: number): number | null {
  const entry = row.ShowStanceList?.[index];
  return entry ? round2(entry.Value / 3) : null;
}

export function toSkillCombatData(row: DimbreathSkillRow): SkillCombatData {
  const spBase = row.SPBase?.Value;
  const bpNeed = row.BPNeed?.Value;
  const bpAdd = row.BPAdd?.Value;

  return {
    energy_gain: spBase ?? null,
    break_main: toBreak(row, 0),
    break_all: toBreak(row, 1),
    break_adjacent: toBreak(row, 2),
    sp_cost: bpNeed !== undefined && bpNeed > 0 ? bpNeed : null,
    sp_gain: bpAdd !== undefined && bpAdd > 0 ? bpAdd : null,
  };
}

/**
 * Arma el mapa SkillID -> datos de combate usando solo filas de nivel 1.
 * Las fuentes null se ignoran y la primera aparición de un SkillID gana.
 */
export function buildSkillCombatMap(
  ...sources: (DimbreathSkillRow[] | null)[]
): Map<number, SkillCombatData> {
  const map = new Map<number, SkillCombatData>();
  for (const rows of sources) {
    if (!rows) continue;
    for (const row of rows) {
      if (row.Level !== 1 || map.has(row.SkillID)) continue;
      map.set(row.SkillID, toSkillCombatData(row));
    }
  }
  return map;
}
