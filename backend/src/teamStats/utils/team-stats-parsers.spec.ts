import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SourceShapeError,
  parseCharacterIds,
  parseDuos,
  parsePlayStats,
  parsePlayers,
  parseSnapshotInfo,
  parseTeams,
  parseVersionFolders,
} from './team-stats-parsers.js';

const fixture = <T>(name: string): T =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'),
  ) as T;

const clone = <T>(value: T): T => structuredClone(value);

// IDs del juego de los personajes del recorte.
const ids = () => parseCharacterIds(fixture('characters'));

describe('parseVersionFolders', () => {
  it('lista las carpetas de versión de la más nueva a la más vieja, ignorando archivos', () => {
    expect(parseVersionFolders(fixture('tree'))).toEqual([
      '4.7.1',
      '4.6.4',
      '4.0.1',
    ]);
  });

  it('compara cada parte como número (4.10.1 es más nueva que 4.7.1)', () => {
    const tree = [
      { type: 'directory', path: '4.7.1' },
      { type: 'directory', path: '4.10.1' },
      { type: 'directory', path: '3.6.3.2' },
      { type: 'directory', path: '4.7.1.2' },
      { type: 'directory', path: 'assets' },
    ];
    expect(parseVersionFolders(tree)).toEqual([
      '4.10.1',
      '4.7.1.2',
      '4.7.1',
      '3.6.3.2',
    ]);
  });

  it('rechaza lo que no es una lista', () => {
    expect(() => parseVersionFolders({ path: '4.7.1' })).toThrow(
      SourceShapeError,
    );
  });
});

describe('parseCharacterIds', () => {
  it('empareja el slug con el ID del juego', () => {
    const map = ids();
    expect(map.get('castorice')).toBe(1407);
    expect(map.get('dan-heng')).toBe(1002);
  });

  it('usa el ID impar de los Trazacaminos, que es el que guardamos', () => {
    const raw = {
      'Physical Trailblazer': {
        id: '8001',
        slug: 'trailblazer-destruction',
        trailblazer_ids: ['8001', '8002'],
      },
      'Physical Trailblazer F': {
        id: '8002',
        slug: 'trailblazer-destruction',
      },
    };
    expect(parseCharacterIds(raw).get('trailblazer-destruction')).toBe(8001);
  });

  it('con el mismo slug en varios nombres gana siempre el ID más bajo', () => {
    const a = { A: { id: '1300', slug: 'x' }, B: { id: '1200', slug: 'x' } };
    const b = { B: { id: '1200', slug: 'x' }, A: { id: '1300', slug: 'x' } };
    expect(parseCharacterIds(a).get('x')).toBe(1200);
    expect(parseCharacterIds(b).get('x')).toBe(1200);
  });

  it('rechaza una forma distinta o vacía', () => {
    expect(() => parseCharacterIds([])).toThrow(SourceShapeError);
    expect(() => parseCharacterIds(null)).toThrow(SourceShapeError);
    expect(() => parseCharacterIds({})).toThrow(SourceShapeError);
  });
});

describe('parsePlayers', () => {
  it('toma el total de la entrada "12"', () => {
    expect(parsePlayers(fixture('demographic'))).toBe(14242);
  });

  it('rechaza si falta el total', () => {
    expect(() => parsePlayers({ '12': { avg_round: 10 } })).toThrow(
      SourceShapeError,
    );
    expect(() => parsePlayers([])).toThrow(SourceShapeError);
  });
});

describe('parseSnapshotInfo', () => {
  it('convierte las fechas dd/mm/aaaa a aaaa-mm-dd y trae la fase', () => {
    expect(parseSnapshotInfo(fixture('config'), '4.7.1')).toEqual({
      collected_at: '2026-11-18',
      phase_name: 'Survival of the Fittest',
      phase_start: '2026-11-02',
      phase_end: '2026-12-14',
    });
  });

  it('deja la fase en null si la recolección no tiene una', () => {
    const config = clone(fixture<Record<string, any>>('config'));
    config['4.7.1'].moc = null;
    expect(parseSnapshotInfo(config, '4.7.1')).toEqual({
      collected_at: '2026-11-18',
      phase_name: null,
      phase_start: null,
      phase_end: null,
    });
  });

  it('rechaza una versión ausente o una fecha inválida', () => {
    expect(() => parseSnapshotInfo(fixture('config'), '9.9.9')).toThrow(
      SourceShapeError,
    );
    const config = clone(fixture<Record<string, any>>('config'));
    config['4.7.1'].collect_date = '31/02/2026';
    expect(() => parseSnapshotInfo(config, '4.7.1')).toThrow(SourceShapeError);
  });
});

describe('parseTeams', () => {
  const players = 14242;

  it('arma los equipos por grupo con el uso del grupo y las rondas', () => {
    const { teams } = parseTeams(fixture('top_combined'), ids(), players);
    const castorice = teams.filter((t) => t.characters[0] === 1407);
    expect(castorice).toContainEqual({
      group: 'E0',
      characters: [1407, expect.any(Number), 1415, 1409],
      usage: 1.91,
      avg_rounds: 10.78,
    });
    const grupos = castorice.map((t) => [t.group, t.usage, t.avg_rounds]);
    expect(grupos).toEqual([
      ['E0', 1.91, 10.78],
      ['E1_E2', 17.7, 7.12],
      ['E3_E6', 6.23, expect.anything()],
    ]);
  });

  it('R3: 99,99 rondas es "sin dato" y se guarda como null', () => {
    const raw = clone(fixture<any[]>('top_combined'));
    raw[0].avg_round = 99.99;
    const { teams } = parseTeams(raw, ids(), players);
    const base = teams.find(
      (t) =>
        t.group === 'E0' && t.characters[0] === ids().get('silver-wolf-lv-999'),
    );
    expect(base?.avg_rounds).toBeNull();
  });

  it('R4: descarta los equipos con menos de 10 usos (uso × jugadores)', () => {
    const raw = clone(fixture<any[]>('top_combined'));
    // 0,07 % de 14.242 jugadores = 9,97 → 10 usos; 0,06 % = 8,5 → 9 usos.
    raw[0].app_rate = 0.07;
    raw[0].app_rate_c1 = 0.06;
    raw[0].app_rate_c6 = 0.0;
    const { teams } = parseTeams([raw[0]], ids(), players);
    expect(teams.map((t) => t.group)).toEqual(['E0']);
  });

  it('R2: omite el equipo entero si un personaje no existe y lo informa', () => {
    const map = ids();
    map.delete('cyrene');
    const { teams, unknownSlugs } = parseTeams(
      fixture('top_combined'),
      map,
      players,
    );
    expect(teams.some((t) => t.characters.includes(1415))).toBe(false);
    expect(unknownSlugs).toContain('cyrene');
  });

  it('un equipo repetido en otro orden queda una sola vez, con el de más uso', () => {
    const raw = clone(fixture<any[]>('top_combined'));
    const first = raw[0];
    const reordered = {
      ...first,
      char_one: first.char_four,
      char_four: first.char_one,
      rank: 99,
      app_rate: 0.5,
      avg_round: 9,
    };
    const una = parseTeams([first, reordered], ids(), players);
    const otra = parseTeams([reordered, first], ids(), players);
    const base = (r: typeof una) => r.teams.filter((t) => t.group === 'E0');
    expect(base(una)).toHaveLength(1);
    expect(base(una)[0].usage).toBe(first.app_rate);
    expect(base(otra)).toEqual(base(una));
    expect(una.duplicates).toBe(3);
  });

  it('a igual uso gana el de menos rondas y después el primero de la fuente', () => {
    const raw = clone(fixture<any[]>('top_combined'));
    const a = { ...raw[0], avg_round: 9 };
    const b = {
      ...raw[0],
      char_one: raw[0].char_two,
      char_two: raw[0].char_one,
      avg_round: 8,
    };
    const { teams } = parseTeams([a, b], ids(), players);
    const base = teams.filter((t) => t.group === 'E0');
    expect(base).toHaveLength(1);
    expect(base[0].avg_rounds).toBe(8);
  });

  it('R5: una fila con otra forma se rechaza entera', () => {
    const sinCampo = clone(fixture<any[]>('top_combined'));
    delete sinCampo[1].app_rate_c1;
    expect(() => parseTeams(sinCampo, ids(), players)).toThrow(
      SourceShapeError,
    );
    const texto = clone(fixture<any[]>('top_combined'));
    texto[0].char_two = 7;
    expect(() => parseTeams(texto, ids(), players)).toThrow(SourceShapeError);
    expect(() => parseTeams({}, ids(), players)).toThrow(SourceShapeError);
  });
});

describe('parseDuos', () => {
  it('arma los compañeros por grupo con porcentaje, rondas y usos', () => {
    const { partners } = parseDuos(fixture('duo_usages'), ids());
    const pearl = partners.filter(
      (p) =>
        p.character_id === ids().get('yao-guang') &&
        p.partner_id === ids().get('pearl'),
    );
    expect(pearl).toEqual([
      {
        character_id: ids().get('yao-guang'),
        partner_id: ids().get('pearl'),
        group: 'E0',
        rate: 87.17,
        avg_rounds: 10.47,
        uses: 985,
      },
      {
        character_id: ids().get('yao-guang'),
        partner_id: ids().get('pearl'),
        group: 'E1_E2',
        rate: 86.37,
        avg_rounds: 7.03,
        uses: 7048,
      },
      {
        character_id: ids().get('yao-guang'),
        partner_id: ids().get('pearl'),
        group: 'E3_E6',
        rate: 83.2,
        avg_rounds: 4.31,
        uses: 1684,
      },
    ]);
  });

  it('salta el relleno "-"', () => {
    const { partners } = parseDuos(fixture('duo_usages'), ids());
    expect(partners.every((p) => p.uses > 0)).toBe(true);
    // yao-guang trae 3 compañeros reales × 3 grupos + pearl 2 × 3
    expect(partners).toHaveLength(15);
  });

  it('R3: 99,99 rondas se guarda como null', () => {
    const raw = clone(fixture<any[]>('duo_usages'));
    raw[0].avg_round_1 = 99.99;
    const { partners } = parseDuos(raw, ids());
    expect(
      partners.find(
        (p) =>
          p.group === 'E0' &&
          p.partner_id === ids().get('pearl') &&
          p.character_id === ids().get('yao-guang'),
      )?.avg_rounds,
    ).toBeNull();
  });

  it('R4: descarta compañeros con menos de 10 usos en su grupo', () => {
    const raw = clone(fixture<any[]>('duo_usages'));
    raw[0].app_flat_1 = 9;
    raw[0].app_flat_e1_1 = 10;
    const { partners } = parseDuos(raw, ids());
    const grupos = partners
      .filter(
        (p) =>
          p.character_id === ids().get('yao-guang') &&
          p.partner_id === ids().get('pearl'),
      )
      .map((p) => p.group);
    expect(grupos).toEqual(['E1_E2', 'E3_E6']);
  });

  it('R2: omite al compañero o al personaje que no existe y lo informa', () => {
    const map = ids();
    map.delete('pearl');
    const { partners, unknownSlugs } = parseDuos(fixture('duo_usages'), map);
    expect(partners.length).toBeGreaterThan(0);
    expect(
      partners.every(
        (p) =>
          p.partner_id !== ids().get('pearl') &&
          p.character_id !== ids().get('pearl'),
      ),
    ).toBe(true);
    expect(unknownSlugs).toContain('pearl');
  });

  it('R5: rechaza porcentajes o usos con otra forma', () => {
    const sinPorcentaje = clone(fixture<any[]>('duo_usages'));
    sinPorcentaje[0].app_rate_1 = 87.17;
    expect(() => parseDuos(sinPorcentaje, ids())).toThrow(SourceShapeError);
    const sinUsos = clone(fixture<any[]>('duo_usages'));
    delete sinUsos[0].app_flat_e6_2;
    expect(() => parseDuos(sinUsos, ids())).toThrow(SourceShapeError);
    expect(() => parseDuos({ rows: [] }, ids())).toThrow(SourceShapeError);
  });
});

describe('parsePlayStats', () => {
  it('toma la fila total, ignora las de rol y las sin dato', () => {
    const stats = parsePlayStats(fixture('builds'), ids());
    expect(stats).toContainEqual({
      character_id: 1407,
      speed: 87.4,
      energy_regen: 0.02,
    });
    expect(stats.map((s) => s.character_id).sort()).toEqual(
      [...new Set(stats.map((s) => s.character_id))].sort(),
    );
    // arlan: velocidad 0 = sin dato
    expect(stats.some((s) => s.speed === 0)).toBe(false);
  });

  it('R4: exige al menos 10 jugadores en la muestra', () => {
    const raw = clone(fixture<any[]>('builds'));
    const dan = raw.find((r) => r.char === 'dan-heng');
    expect(dan.sample_size_players_moc).toBe(4);
    dan.sample_size_players_moc = 10;
    expect(
      parsePlayStats(raw, ids()).some((s) => s.character_id === 1002),
    ).toBe(true);
    dan.sample_size_players_moc = 9;
    expect(
      parsePlayStats(raw, ids()).some((s) => s.character_id === 1002),
    ).toBe(false);
  });

  it('R5: rechaza una forma distinta', () => {
    expect(() => parsePlayStats({}, ids())).toThrow(SourceShapeError);
    expect(() => parsePlayStats([{ char: 'x' }], ids())).toThrow(
      SourceShapeError,
    );
  });
});
