import type { DimbreathRankRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';
import { xxh64Key } from '../../dimbreath/xxh64.js';

/** Habilidad mínima que hace falta para resolver referencias entre textos. */
export interface RankSkillRef {
  desc: string;
  params: number[][];
}

export interface RankDraft {
  id: number;
  rank: number;
  name: string;
  desc: string;
  params: number[];
  icon: string;
  level_up_skills: Record<string, number>;
}

// #{series_ref_skill_desc:UIText_SeriesSkillDescFormat,<skillId>,<nivel>}
const SERIES_REF = /#\{series_ref_skill_desc:[^,}]*,(\d+),(\d+)\}/;
const SERIES_REF_ALL = new RegExp(SERIES_REF.source, 'g');

/** Hashes (xxHash64 decimal) de Name y Desc de cada eidolón, para pedirlos al TextMap. */
export function rankTextKeys(rows: DimbreathRankRow[]): string[] {
  const keys: string[] = [];
  for (const row of rows) {
    if (row.Name) keys.push(xxh64Key(row.Name));
    if (row.Desc) keys.push(xxh64Key(row.Desc));
  }
  return keys;
}

/**
 * Resuelve la referencia a la descripción de otra habilidad que traen algunos eidolones.
 * - Sin referencia: devuelve todo igual con `resolved: null`.
 * - Con la habilidad disponible y sin params propios: la referencia se reemplaza por la
 *   descripción de la habilidad y se usan sus params del nivel indicado (`resolved: true`).
 * - En cualquier otro caso se quita la referencia y los separadores sobrantes del final
 *   (`resolved: false`). Nunca queda `#{` en la descripción.
 */
export function resolveSeriesRef(
  desc: string,
  params: number[],
  skills: Record<string, RankSkillRef>,
): { desc: string; params: number[]; resolved: boolean | null } {
  const match = SERIES_REF.exec(desc);
  if (!match) return { desc, params, resolved: null };

  const skill = skills[match[1]];
  const levelParams = skill?.params?.[Number(match[2]) - 1];
  if (skill && params.length === 0 && levelParams) {
    return {
      desc: desc.replace(SERIES_REF_ALL, () => skill.desc),
      params: [...levelParams],
      resolved: true,
    };
  }

  return {
    desc: desc.replace(SERIES_REF_ALL, '').replace(/[\s:]+$/, ''),
    params,
    resolved: false,
  };
}

/**
 * Arma los eidolones agrupados por id de personaje (RankID / 100) y ordenados por rank.
 * Las filas sin nombre o descripción en el TextMap se saltean y van a `missingText`;
 * las que tenían una referencia entre habilidades sin resolver van a `unresolvedRefs`.
 */
export function buildRanksByCharacter(
  rows: DimbreathRankRow[],
  texts: Map<string, string>,
  skills: Record<string, RankSkillRef>,
  iconBase: string,
  rankIcons: Record<string, { icon?: string }> | null,
): {
  ranks: Map<number, RankDraft[]>;
  missingText: number[];
  unresolvedRefs: number[];
  iconFallback: number[];
} {
  const ranks = new Map<number, RankDraft[]>();
  const missingText: number[] = [];
  const unresolvedRefs: number[] = [];
  const iconFallback: number[] = [];

  for (const row of rows) {
    const name = row.Name ? texts.get(xxh64Key(row.Name)) : undefined;
    const rawDesc = row.Desc ? texts.get(xxh64Key(row.Desc)) : undefined;
    if (!name || name.trim() === '' || !rawDesc || rawDesc.trim() === '') {
      missingText.push(row.RankID);
      continue;
    }

    const resolved = resolveSeriesRef(
      rawDesc,
      (row.Param ?? []).map((p) => p.Value),
      skills,
    );
    if (resolved.resolved === false) unresolvedRefs.push(row.RankID);

    const characterId = Math.floor(row.RankID / 100);
    // El juego reusa el icono de la habilidad en algunos eidolones: se toma el de character_ranks.json
    const mappedIcon = rankIcons?.[String(row.RankID)]?.icon;
    let icon: string;
    if (mappedIcon && mappedIcon.trim() !== '') {
      icon = `${iconBase}${mappedIcon}`;
    } else {
      icon = `${iconBase}icon/skill/${characterId}_rank${row.Rank}.png`;
      iconFallback.push(row.RankID);
    }
    const draft: RankDraft = {
      id: row.RankID,
      rank: row.Rank,
      name,
      desc: resolved.desc,
      params: resolved.params,
      icon,
      level_up_skills: row.SkillAddLevelList ?? {},
    };
    const list = ranks.get(characterId);
    if (list) list.push(draft);
    else ranks.set(characterId, [draft]);
  }

  for (const list of ranks.values()) list.sort((a, b) => a.rank - b.rank);
  return { ranks, missingText, unresolvedRefs, iconFallback };
}
