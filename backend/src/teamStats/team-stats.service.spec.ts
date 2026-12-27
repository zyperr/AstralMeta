import { readFileSync } from 'node:fs';
import { HttpException, NotFoundException } from '@nestjs/common';
import { In } from 'typeorm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CharacterPartner } from './entities/character-partner.entity.js';
import { CharacterPlayStat } from './entities/character-play-stat.entity.js';
import { TeamStatSnapshot } from './entities/team-stat-snapshot.entity.js';
import { TeamUsage } from './entities/team-usage.entity.js';
import { MIN_IMPORT, TeamStatsService } from './team-stats.service.js';

const fixture = (name: string): any =>
  JSON.parse(
    readFileSync(
      new URL(`./utils/fixtures/${name}.json`, import.meta.url),
      'utf8',
    ),
  );

const HF =
  'https://huggingface.co/datasets/LvlUrArti/MocDataProcessed/resolve/main';
const TREE_URL =
  'https://huggingface.co/api/datasets/LvlUrArti/MocDataProcessed/tree/main';
const GH = 'https://raw.githubusercontent.com/LvlUrArti/MocStats/HEAD/data';

const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), init);

/** Respuestas de la fuente: el recorte real, con la posibilidad de pisar cada URL. */
function stubSource(
  overrides: Record<string, () => Response | Promise<Response>> = {},
) {
  const config = fixture('config');
  config['4.6.4'] = config['4.7.1'];
  const routes: Record<string, () => Response | Promise<Response>> = {
    [TREE_URL]: () => json(fixture('tree')),
    [`${HF}/4.7.1/moc/comps/top_combined.json`]: () =>
      json(fixture('top_combined')),
    [`${HF}/4.7.1/moc/chars/duo_usages.json`]: () =>
      json(fixture('duo_usages')),
    [`${HF}/4.7.1/moc/chars/demographic.json`]: () =>
      json(fixture('demographic')),
    [`${HF}/4.7.1/builds.json`]: () => json(fixture('builds')),
    [`${GH}/characters.json`]: () => json(fixture('characters')),
    [`${GH}/versions/config.json`]: () => json(config),
    ...overrides,
  };
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    const route = routes[url];
    if (!route) return new Response('no existe', { status: 404 });
    return route();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const GAME_IDS = Object.values(fixture('characters')).map((c: any) =>
  Number(c.id),
);

function buildService(
  options: {
    knownIds?: number[];
    exists?: boolean;
    snapshot?: object | null;
    playStat?: object | null;
    usages?: object[];
    partners?: object[];
    cards?: object[];
  } = {},
) {
  const {
    knownIds = GAME_IDS,
    exists = true,
    snapshot = null,
    playStat = null,
    usages = [],
    partners = [],
    cards = [],
  } = options;
  const characterRepo = {
    find: vi.fn(async (args: any) =>
      args?.where?.id ? cards : knownIds.map((id) => ({ id })),
    ),
    exists: vi.fn().mockResolvedValue(exists),
  };
  const snapshotRepo = { findOne: vi.fn().mockResolvedValue(snapshot) };
  const usageRepo = { find: vi.fn().mockResolvedValue(usages) };
  const partnerRepo = { find: vi.fn().mockResolvedValue(partners) };
  const playStatRepo = { findOne: vi.fn().mockResolvedValue(playStat) };
  const manager = {
    query: vi.fn().mockResolvedValue(undefined),
    insert: vi.fn().mockResolvedValue(undefined),
  };
  const dataSource = {
    transaction: vi.fn(async (work: (m: typeof manager) => Promise<void>) =>
      work(manager),
    ),
  };
  const service = new TeamStatsService(
    characterRepo as never,
    snapshotRepo as never,
    usageRepo as never,
    partnerRepo as never,
    playStatRepo as never,
    dataSource as never,
  );
  // Los recortes de la fuente son chicos: los pisos reales se prueban aparte.
  service.minimums = { teams: 1, partners: 1, playStats: 1 };
  return {
    service,
    characterRepo,
    snapshotRepo,
    usageRepo,
    partnerRepo,
    playStatRepo,
    manager,
    dataSource,
  };
}

const inserted = (
  manager: { insert: ReturnType<typeof vi.fn> },
  entity: unknown,
) =>
  manager.insert.mock.calls
    .filter(([target]) => target === entity)
    .flatMap(([, rows]) => (Array.isArray(rows) ? rows : [rows]));

async function rejection(promise: Promise<unknown>): Promise<HttpException> {
  try {
    await promise;
  } catch (error) {
    return error as HttpException;
  }
  throw new Error('se esperaba un error');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TeamStatsService.sync', () => {
  it('R1: importa la recolección más nueva con datos de la Memoria del Caos', async () => {
    const fetchMock = stubSource({
      [`${HF}/4.7.1/moc/comps/top_combined.json`]: () =>
        new Response('no existe', { status: 404 }),
      [`${HF}/4.6.4/moc/comps/top_combined.json`]: () =>
        json(fixture('top_combined')),
      [`${HF}/4.6.4/moc/chars/duo_usages.json`]: () =>
        json(fixture('duo_usages')),
      [`${HF}/4.6.4/moc/chars/demographic.json`]: () =>
        json(fixture('demographic')),
      [`${HF}/4.6.4/builds.json`]: () => json(fixture('builds')),
    });
    const { service, manager } = buildService();

    const result = await service.sync();

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(
      urls.indexOf(`${HF}/4.7.1/moc/comps/top_combined.json`),
    ).toBeLessThan(urls.indexOf(`${HF}/4.6.4/moc/comps/top_combined.json`));
    expect(urls).toContain(`${HF}/4.6.4/builds.json`);
    expect(urls).not.toContain(`${HF}/4.0.1/moc/comps/top_combined.json`);
    expect(result.version).toBe('4.6.4');
    expect(inserted(manager, TeamStatSnapshot)[0]).toMatchObject({
      id: 1,
      version: '4.6.4',
    });
  });

  it('R1: sin carpetas de versión con datos responde 502 y no escribe', async () => {
    stubSource({
      [`${HF}/4.7.1/moc/comps/top_combined.json`]: () =>
        new Response('', { status: 404 }),
      [`${HF}/4.6.4/moc/comps/top_combined.json`]: () =>
        new Response('', { status: 404 }),
      [`${HF}/4.0.1/moc/comps/top_combined.json`]: () =>
        new Response('', { status: 404 }),
    });
    const { service, dataSource } = buildService();

    const error = await rejection(service.sync());

    expect(error.getStatus()).toBe(502);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('guarda la recolección, los equipos, los compañeros y los promedios', async () => {
    stubSource();
    const { service, manager } = buildService();

    const result = await service.sync();

    expect(inserted(manager, TeamStatSnapshot)).toEqual([
      expect.objectContaining({
        id: 1,
        version: '4.7.1',
        phase_name: 'Survival of the Fittest',
        phase_start: '2026-11-02',
        phase_end: '2026-12-14',
        collected_at: '2026-11-18',
        players: 14242,
      }),
    ]);
    const usages = inserted(manager, TeamUsage);
    expect(usages).toContainEqual({
      eidolon_group: 'E0',
      character_1_id: 1407,
      character_2_id: expect.any(Number),
      character_3_id: 1415,
      character_4_id: 1409,
      usage: 1.91,
      avg_rounds: 10.78,
    });
    expect(inserted(manager, CharacterPartner)).toContainEqual(
      expect.objectContaining({ eidolon_group: 'E0', rate: 87.17, uses: 985 }),
    );
    expect(inserted(manager, CharacterPlayStat)).toContainEqual({
      character_id: 1407,
      speed: 87.4,
      energy_regen: 0.02,
    });
    expect(result).toMatchObject({
      version: '4.7.1',
      players: 14242,
      teams: usages.length,
      partners: inserted(manager, CharacterPartner).length,
      play_stats: inserted(manager, CharacterPlayStat).length,
    });
  });

  it('R5: reemplaza todo en una sola transacción, tomando antes un candado asesor', async () => {
    stubSource();
    const { service, manager, dataSource } = buildService();

    await service.sync();

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    const queries = manager.query.mock.calls.map(([sql]) => String(sql));
    expect(queries[0]).toContain('pg_advisory_xact_lock');
    for (const table of [
      'team_usages',
      'character_partners',
      'character_play_stats',
      'team_stat_snapshots',
    ]) {
      expect(
        queries.some((q) => q.startsWith('DELETE') && q.includes(table)),
      ).toBe(true);
    }
    // el candado va antes que cualquier borrado o inserción
    const firstWrite = Math.min(
      ...manager.insert.mock.invocationCallOrder,
      ...manager.query.mock.invocationCallOrder.slice(1),
    );
    expect(manager.query.mock.invocationCallOrder[0]).toBeLessThan(firstWrite);
  });

  it('R2: omite el equipo entero si un personaje no existe en la base', async () => {
    stubSource();
    const { service, manager } = buildService({
      knownIds: GAME_IDS.filter((id) => id !== 1415), // Cirene
    });

    await service.sync();

    const usages = inserted(manager, TeamUsage);
    expect(usages.length).toBeGreaterThan(0);
    expect(usages.some((u) => Object.values(u).includes(1415))).toBe(false);
    const partners = inserted(manager, CharacterPartner);
    expect(
      partners.some((p) => p.character_id === 1415 || p.partner_id === 1415),
    ).toBe(false);
  });

  it('R5: un archivo que no se descarga responde 502 con el nombre y no toca la base', async () => {
    for (const [url, nombre] of [
      [`${HF}/4.7.1/moc/chars/duo_usages.json`, 'duo_usages.json'],
      [`${HF}/4.7.1/builds.json`, 'builds.json'],
      [`${GH}/characters.json`, 'characters.json'],
      [`${GH}/versions/config.json`, 'config.json'],
      [TREE_URL, 'carpetas'],
    ]) {
      stubSource({ [url]: () => new Response('error', { status: 500 }) });
      const { service, dataSource, manager } = buildService();

      const error = await rejection(service.sync());

      expect(error.getStatus()).toBe(502);
      expect(String(error.message)).toContain(nombre);
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.insert).not.toHaveBeenCalled();
    }
  });

  it('R5: un error de red o un tiempo agotado responde 502', async () => {
    stubSource({
      [`${HF}/4.7.1/builds.json`]: () => {
        throw new DOMException('timeout', 'TimeoutError');
      },
    });
    const { service, dataSource } = buildService();

    const error = await rejection(service.sync());

    expect(error.getStatus()).toBe(502);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('R5: usa un tiempo máximo en cada descarga', async () => {
    const fetchMock = stubSource();
    const { service } = buildService();

    await service.sync();

    for (const [, init] of fetchMock.mock.calls as unknown as [
      unknown,
      RequestInit,
    ][]) {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it('R5: no confía en el tamaño: rechaza lo declarado o recibido por encima del tope', async () => {
    stubSource({
      [`${HF}/4.7.1/builds.json`]: () =>
        json(fixture('builds'), { headers: { 'content-length': '999999999' } }),
    });
    const a = buildService();
    expect((await rejection(a.service.sync())).getStatus()).toBe(502);
    expect(a.dataSource.transaction).not.toHaveBeenCalled();

    const chunk = new Uint8Array(1024 * 1024).fill(32);
    stubSource({
      [`${HF}/4.7.1/builds.json`]: () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              controller.enqueue(chunk);
            },
          }),
        ),
    });
    const b = buildService();
    expect((await rejection(b.service.sync())).getStatus()).toBe(502);
    expect(b.dataSource.transaction).not.toHaveBeenCalled();
  });

  it('R5: un archivo con otra forma o que no es JSON responde 502 sin tocar la base', async () => {
    const casos: Record<string, () => Response> = {
      [`${HF}/4.7.1/moc/comps/top_combined.json`]: () => json({ teams: [] }),
      [`${HF}/4.7.1/moc/chars/duo_usages.json`]: () =>
        json([{ char: 'x', char_1: 'y', app_rate_1: 5 }]),
      [`${HF}/4.7.1/moc/chars/demographic.json`]: () => json({ '12': {} }),
      [`${HF}/4.7.1/builds.json`]: () => new Response('<html>'),
    };
    for (const [url, respuesta] of Object.entries(casos)) {
      stubSource({ [url]: respuesta });
      const { service, dataSource, manager } = buildService();

      const error = await rejection(service.sync());

      expect(error.getStatus()).toBe(502);
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.query).not.toHaveBeenCalled();
    }
  });

  it('R5: sin equipos o sin compañeros después de filtrar responde 502 y no borra nada', async () => {
    stubSource();
    const sinEquipos = buildService({ knownIds: [9999] });
    expect((await rejection(sinEquipos.service.sync())).getStatus()).toBe(502);
    expect(sinEquipos.dataSource.transaction).not.toHaveBeenCalled();

    stubSource({
      [`${HF}/4.7.1/moc/chars/duo_usages.json`]: () => json([]),
    });
    const sinCompaneros = buildService();
    const error = await rejection(sinCompaneros.service.sync());
    expect(error.getStatus()).toBe(502);
    expect(sinCompaneros.dataSource.transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['equipos', { teams: 1000 }],
    ['compañeros', { partners: 1000 }],
    ['promedios', { playStats: 1000 }],
  ])(
    'R5: una fuente con muy pocos %s se toma por incompleta: 502 y no borra nada',
    async (nombre, floor) => {
      stubSource();
      const { service, dataSource } = buildService();
      service.minimums = { ...service.minimums, ...floor };

      const error = await service.sync().catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(502);
      expect((error as HttpException).message).toContain(nombre);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    },
  );

  it('R5: sin promedios de velocidad responde 502 y no borra nada', async () => {
    stubSource({ [`${HF}/4.7.1/builds.json`]: () => json([]) });
    const { service, dataSource } = buildService();

    await expect(service.sync()).rejects.toMatchObject({ status: 502 });
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('R5: no reemplaza una recolección por otra más vieja: 502 y no borra nada', async () => {
    stubSource({
      [`${HF}/4.7.1/moc/comps/top_combined.json`]: () =>
        new Response('no existe', { status: 404 }),
      [`${HF}/4.6.4/moc/comps/top_combined.json`]: () =>
        json(fixture('top_combined')),
    });
    const { service, dataSource } = buildService({
      snapshot: { version: '4.7.1' },
    });

    const error = await rejection(service.sync());

    expect(error.getStatus()).toBe(502);
    expect(error.message).toContain('4.6.4');
    expect(error.message).toContain('4.7.1');
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('R5: vuelve a importar la misma versión y acepta una más nueva', async () => {
    for (const version of ['4.7.1', '4.6.4']) {
      stubSource();
      const { service, dataSource } = buildService({ snapshot: { version } });
      expect((await service.sync()).version).toBe('4.7.1');
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    }
  });

  it.each(['app_rate', 'app_rate_c1', 'app_rate_c6'])(
    'R5: un grupo que llega sin equipos (%s en 0) se toma por incompleto: 502',
    async (campo) => {
      stubSource({
        [`${HF}/4.7.1/moc/comps/top_combined.json`]: () =>
          json(
            fixture('top_combined').map((row: object) => ({
              ...row,
              [campo]: 0,
            })),
          ),
      });
      const { service, dataSource } = buildService();

      expect((await rejection(service.sync())).getStatus()).toBe(502);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, '24.4%'])(
    'R5: energy_regen con otro formato (%s) responde 502 en vez de perder el dato',
    async (energy_regen) => {
      stubSource({
        [`${HF}/4.7.1/builds.json`]: () =>
          json(
            fixture('builds').map((row: object) => ({ ...row, energy_regen })),
          ),
      });
      const { service, dataSource } = buildService();

      const error = await rejection(service.sync());
      expect(error.getStatus()).toBe(502);
      expect(error.message).toContain('energy_regen');
      expect(dataSource.transaction).not.toHaveBeenCalled();
    },
  );

  it('R5: los pisos dejan pasar a lo mínimo que trajo el formato actual (desde la 4.6.2)', () => {
    expect(MIN_IMPORT.teams).toBeLessThan(432);
    expect(MIN_IMPORT.partners).toBeLessThan(1219);
    expect(MIN_IMPORT.playStats).toBeLessThan(63);
  });

  it('R5: si falla una escritura dentro de la transacción el error sale y no hay respuesta parcial', async () => {
    stubSource();
    const { service, manager } = buildService();
    manager.insert.mockRejectedValueOnce(new Error('falla la base'));

    await expect(service.sync()).rejects.toThrow('falla la base');
  });

  it('R5: una segunda corrida deja lo mismo (mismas filas, mismo orden)', async () => {
    stubSource();
    const a = buildService();
    const b = buildService();
    await a.service.sync();
    await b.service.sync();
    expect(b.manager.insert.mock.calls).toEqual(a.manager.insert.mock.calls);
  });
});

const card = (id: number, name: string) => ({
  id,
  name,
  rarity: 5,
  path: 'Memory',
  element: 'Quantum',
  icon: `https://img/${id}.png`,
});

describe('TeamStatsService.getForCharacter', () => {
  const snapshot = {
    id: 1,
    version: '4.7.1',
    phase_name: 'Survival of the Fittest',
    phase_start: '2026-11-02',
    phase_end: '2026-12-14',
    collected_at: '2026-11-18',
    players: 14242,
  };
  const usage = (
    id: number,
    group: string,
    usageValue: number,
    avg: number | null,
    members = [1407, 1000 + id, 1415, 1409],
  ) => ({
    id,
    eidolon_group: group,
    character_1_id: members[0],
    character_2_id: members[1],
    character_3_id: members[2],
    character_4_id: members[3],
    usage: usageValue,
    avg_rounds: avg,
  });
  const partner = (
    partner_id: number,
    group: string,
    rate: number,
    uses = 100,
  ) => ({
    character_id: 1407,
    partner_id,
    eidolon_group: group,
    rate,
    avg_rounds: 10.7,
    uses,
  });

  it('R9: un personaje inexistente responde 404 con el mensaje del proyecto', async () => {
    const { service, usageRepo } = buildService({ exists: false });

    const error = await service.getForCharacter(99999).catch((e) => e);

    expect(error).toBeInstanceOf(NotFoundException);
    expect(error.message).toBe(
      'No se encontró ningún personaje con el ID 99999',
    );
    expect(usageRepo.find).not.toHaveBeenCalled();
  });

  it('R9: sin datos responde los tres grupos vacíos, snapshot y play_stats en null', async () => {
    const { service } = buildService();

    const result = await service.getForCharacter(1407);

    expect(result).toEqual({
      snapshot: null,
      play_stats: null,
      groups: [
        { group: 'E0', teams: [], partners: [] },
        { group: 'E1_E2', teams: [], partners: [] },
        { group: 'E3_E6', teams: [], partners: [] },
      ],
    });
  });

  it('R7: devuelve el contrato con snapshot, velocidad y personajes completos', async () => {
    const { service } = buildService({
      snapshot,
      playStat: { character_id: 1407, speed: 145.67, energy_regen: 24.4 },
      usages: [usage(1, 'E0', 1.91, 10.78, [1407, 1408, 1415, 1409])],
      partners: [partner(1409, 'E0', 100, 341)],
      cards: [
        card(1407, 'Castorice'),
        card(1408, 'M7'),
        card(1415, 'Cirene'),
        card(1409, 'Hyacine'),
      ],
    });

    const result = await service.getForCharacter(1407);

    expect(result.snapshot).toEqual({
      version: '4.7.1',
      phase_name: 'Survival of the Fittest',
      phase_start: '2026-11-02',
      phase_end: '2026-12-14',
      collected_at: '2026-11-18',
      players: 14242,
    });
    expect(result.play_stats).toEqual({ speed: 145.67, energy_regen: 24.4 });
    expect(result.groups.map((g) => g.group)).toEqual(['E0', 'E1_E2', 'E3_E6']);
    expect(result.groups[0].teams).toEqual([
      {
        usage: 1.91,
        avg_rounds: 10.78,
        characters: [
          card(1407, 'Castorice'),
          card(1408, 'M7'),
          card(1415, 'Cirene'),
          card(1409, 'Hyacine'),
        ],
      },
    ]);
    expect(result.groups[0].partners).toEqual([
      {
        rate: 100,
        avg_rounds: 10.7,
        uses: 341,
        character: card(1409, 'Hyacine'),
      },
    ]);
    expect(result.groups[1]).toEqual({
      group: 'E1_E2',
      teams: [],
      partners: [],
    });
  });

  it('R7: deja null los campos de velocidad que no existen y avg_rounds sin dato', async () => {
    const { service } = buildService({
      snapshot,
      playStat: { character_id: 1407, speed: 120, energy_regen: null },
      usages: [usage(1, 'E0', 1, null, [1407, 1, 2, 3])],
      cards: [card(1407, 'A'), card(1, 'B'), card(2, 'C'), card(3, 'D')],
    });

    const result = await service.getForCharacter(1407);

    expect(result.play_stats).toEqual({ speed: 120, energy_regen: null });
    expect(result.groups[0].teams[0].avg_rounds).toBeNull();
  });

  it('R7: trae como máximo 5 equipos y 8 compañeros por grupo', async () => {
    const usages = Array.from({ length: 7 }, (_, i) =>
      usage(i + 1, 'E1_E2', 10 - i, 8),
    );
    const partners = Array.from({ length: 10 }, (_, i) =>
      partner(2000 + i, 'E1_E2', 90 - i),
    );
    const { service } = buildService({
      snapshot,
      usages,
      partners,
      cards: Array.from({ length: 2100 }, (_, i) => card(i, `P${i}`)),
    });

    const result = await service.getForCharacter(1407);

    expect(result.groups[1].teams).toHaveLength(5);
    expect(result.groups[1].partners).toHaveLength(8);
  });

  it('R8: ordena los equipos por uso y, a igual uso, por menos rondas (null al final)', async () => {
    const { service } = buildService({
      snapshot,
      usages: [
        usage(1, 'E0', 2, 9),
        usage(2, 'E0', 5, 12),
        usage(3, 'E0', 2, 7),
        usage(4, 'E0', 2, null),
      ],
      cards: Array.from({ length: 1500 }, (_, i) => card(i, `P${i}`)),
    });

    const result = await service.getForCharacter(1407);

    expect(result.groups[0].teams.map((t) => [t.usage, t.avg_rounds])).toEqual([
      [5, 12],
      [2, 7],
      [2, 9],
      [2, null],
    ]);
  });

  it('R8: ordena los compañeros por porcentaje de aparición', async () => {
    const { service } = buildService({
      snapshot,
      partners: [
        partner(1, 'E0', 40),
        partner(2, 'E0', 90),
        partner(3, 'E0', 65),
      ],
      cards: [card(1, 'A'), card(2, 'B'), card(3, 'C')],
    });

    const result = await service.getForCharacter(1407);

    expect(result.groups[0].partners.map((p) => p.rate)).toEqual([90, 65, 40]);
    expect(result.groups[0].partners.map((p) => p.character.id)).toEqual([
      2, 3, 1,
    ]);
  });

  it('R10: pocas consultas, sin una por equipo: una por tabla y una sola para los personajes', async () => {
    const {
      service,
      characterRepo,
      snapshotRepo,
      usageRepo,
      partnerRepo,
      playStatRepo,
    } = buildService({
      snapshot,
      usages: [usage(1, 'E0', 3, 9), usage(2, 'E3_E6', 4, 5)],
      partners: [partner(1409, 'E0', 80)],
      cards: Array.from({ length: 1500 }, (_, i) => card(i, `P${i}`)),
    });

    await service.getForCharacter(1407);

    expect(characterRepo.exists).toHaveBeenCalledTimes(1);
    expect(snapshotRepo.findOne).toHaveBeenCalledTimes(1);
    expect(playStatRepo.findOne).toHaveBeenCalledTimes(1);
    expect(usageRepo.find).toHaveBeenCalledTimes(1);
    expect(partnerRepo.find).toHaveBeenCalledTimes(1);
    expect(characterRepo.find).toHaveBeenCalledTimes(1);
    const where = usageRepo.find.mock.calls[0][0].where;
    expect(where).toEqual([
      { character_1_id: 1407 },
      { character_2_id: 1407 },
      { character_3_id: 1407 },
      { character_4_id: 1407 },
    ]);
    const cardArgs = characterRepo.find.mock.calls[0][0];
    expect(cardArgs.where.id).toEqual(In(expect.any(Array)));
    expect(cardArgs.relations).toBeUndefined();
  });
});
