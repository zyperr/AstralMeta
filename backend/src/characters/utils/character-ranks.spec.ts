import { xxh64Key } from '../../dimbreath/xxh64.js';
import type { DimbreathRankRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';
import {
  buildRanksByCharacter,
  rankTextKeys,
  resolveSeriesRef,
} from './character-ranks.js';

const ICON_BASE = 'https://ejemplo.test/';

function row(
  rankId: number,
  rank: number,
  params: number[] = [],
  levels: Record<string, number> = {},
): DimbreathRankRow {
  return {
    RankID: rankId,
    Rank: rank,
    Name: `AvatarRankName_${rankId}`,
    Desc: `AvatarRankDesc_${rankId}`,
    SkillAddLevelList: levels,
    Param: params.map((Value) => ({ Value })),
  };
}

function texts(entries: Record<number, [string, string]>) {
  const map = new Map<string, string>();
  for (const [id, [name, desc]] of Object.entries(entries)) {
    map.set(xxh64Key(`AvatarRankName_${id}`), name);
    map.set(xxh64Key(`AvatarRankDesc_${id}`), desc);
  }
  return map;
}

const SERIES_DESC =
  'Mejora los efectos de <u>Apoteosis</u>:\n#{series_ref_skill_desc:UIText_SeriesSkillDescFormat,151129,2}';
const SKILLS = {
  '151129': {
    desc: 'Recupera un #1[i]% del Gozo. Aumenta un #3[i]%.',
    params: [
      [0.1, 0.3, 0.12],
      [0.1, 0.6, 0.2],
    ],
  },
};

describe('rankTextKeys', () => {
  it('devuelve los hashes de Name y Desc de cada fila', () => {
    expect(rankTextKeys([row(110201, 1)])).toEqual([
      xxh64Key('AvatarRankName_110201'),
      xxh64Key('AvatarRankDesc_110201'),
    ]);
  });
});

describe('resolveSeriesRef', () => {
  it('no toca descripciones sin referencia', () => {
    expect(resolveSeriesRef('Texto', [1], {})).toEqual({
      desc: 'Texto',
      params: [1],
      resolved: null,
    });
  });

  it('reemplaza la referencia por la habilidad y usa sus params del nivel', () => {
    const result = resolveSeriesRef(SERIES_DESC, [], SKILLS);
    expect(result.resolved).toBe(true);
    expect(result.desc).not.toContain('#{');
    expect(result.desc).toContain('Recupera un #1[i]% del Gozo');
    expect(result.params).toEqual([0.1, 0.6, 0.2]);
  });

  it('limpia la referencia si la habilidad no existe', () => {
    const result = resolveSeriesRef(SERIES_DESC, [], {});
    expect(result.resolved).toBe(false);
    expect(result.desc).toBe('Mejora los efectos de <u>Apoteosis</u>');
    expect(result.desc).not.toContain('#{');
  });

  it('limpia la referencia si el eidolón ya trae params propios', () => {
    const result = resolveSeriesRef(SERIES_DESC, [5], SKILLS);
    expect(result.resolved).toBe(false);
    expect(result.params).toEqual([5]);
    expect(result.desc).not.toContain('#{');
  });
});

describe('buildRanksByCharacter', () => {
  it('arma el eidolón con texto, params e icono', () => {
    const map = texts({ 110201: ['Corte total', 'Aumenta un #2[i]%.'] });
    const { ranks, missingText } = buildRanksByCharacter(
      [row(110201, 1, [0.8, 0.15], { '110201': 2 })],
      map,
      {},
      ICON_BASE,
      null,
    );
    expect(missingText).toEqual([]);
    expect(ranks.get(1102)).toEqual([
      {
        id: 110201,
        rank: 1,
        name: 'Corte total',
        desc: 'Aumenta un #2[i]%.',
        params: [0.8, 0.15],
        icon: 'https://ejemplo.test/icon/skill/1102_rank1.png',
        level_up_skills: { '110201': 2 },
      },
    ]);
  });

  it('resuelve la referencia entre habilidades', () => {
    const map = texts({ 151102: ['Entre su mirada y la tuya', SERIES_DESC] });
    const { ranks, unresolvedRefs } = buildRanksByCharacter(
      [row(151102, 2)],
      map,
      SKILLS,
      ICON_BASE,
      null,
    );
    const rank = ranks.get(1511)![0];
    expect(rank.desc).not.toContain('#{');
    expect(rank.params).toEqual([0.1, 0.6, 0.2]);
    expect(unresolvedRefs).toEqual([]);
  });

  it('limpia la referencia si la habilidad no existe y lo reporta', () => {
    const map = texts({ 151102: ['Entre su mirada y la tuya', SERIES_DESC] });
    const { ranks, unresolvedRefs } = buildRanksByCharacter(
      [row(151102, 2)],
      map,
      {},
      ICON_BASE,
      null,
    );
    expect(ranks.get(1511)![0].desc).not.toContain('#{');
    expect(unresolvedRefs).toEqual([151102]);
  });

  it('saltea filas sin texto y las reporta', () => {
    const map = texts({ 110201: ['Corte total', 'Desc'] });
    const { ranks, missingText } = buildRanksByCharacter(
      [row(110201, 1), row(110202, 2)],
      map,
      {},
      ICON_BASE,
      null,
    );
    expect(missingText).toEqual([110202]);
    expect(ranks.get(1102)).toHaveLength(1);
  });

  it('usa el icono de character_ranks.json cuando existe', () => {
    const map = texts({
      110201: ['A', 'a'],
      110203: ['C', 'c'],
      110205: ['E', 'e'],
    });
    const rankIcons = {
      '110201': { icon: 'icon/skill/1102_rank1.png' },
      '110203': { icon: 'icon/skill/1102_skill.png' },
      '110205': { icon: 'icon/skill/1102_ultimate.png' },
    };
    const { ranks, iconFallback } = buildRanksByCharacter(
      [row(110201, 1), row(110203, 3), row(110205, 5)],
      map,
      {},
      ICON_BASE,
      rankIcons,
    );
    expect(ranks.get(1102)!.map((r) => r.icon)).toEqual([
      'https://ejemplo.test/icon/skill/1102_rank1.png',
      'https://ejemplo.test/icon/skill/1102_skill.png',
      'https://ejemplo.test/icon/skill/1102_ultimate.png',
    ]);
    expect(iconFallback).toEqual([]);
  });

  it('usa el patrón de respaldo si no hay mapa de iconos', () => {
    const map = texts({ 110202: ['B', 'b'] });
    const { ranks, iconFallback } = buildRanksByCharacter(
      [row(110202, 2)],
      map,
      {},
      ICON_BASE,
      null,
    );
    expect(ranks.get(1102)![0].icon).toBe('https://ejemplo.test/icon/skill/1102_rank2.png');
    expect(iconFallback).toEqual([110202]);
  });

  it('usa el patrón de respaldo si el RankID no está en el mapa', () => {
    const map = texts({ 110201: ['A', 'a'], 110202: ['B', 'b'] });
    const { ranks, iconFallback } = buildRanksByCharacter(
      [row(110201, 1), row(110202, 2)],
      map,
      {},
      ICON_BASE,
      { '110201': { icon: 'icon/skill/1102_rank1.png' } },
    );
    expect(ranks.get(1102)![1].icon).toBe('https://ejemplo.test/icon/skill/1102_rank2.png');
    expect(iconFallback).toEqual([110202]);
  });

  it('agrupa por personaje y ordena por rank', () => {
    const map = texts({
      110203: ['C', 'c'],
      110201: ['A', 'a'],
      130801: ['X', 'x'],
    });
    const { ranks } = buildRanksByCharacter(
      [row(110203, 3), row(130801, 1), row(110201, 1)],
      map,
      {},
      ICON_BASE,
      null,
    );
    expect(ranks.get(1102)!.map((r) => r.rank)).toEqual([1, 3]);
    expect(ranks.get(1308)).toHaveLength(1);
    expect(ranks.size).toBe(2);
  });
});
