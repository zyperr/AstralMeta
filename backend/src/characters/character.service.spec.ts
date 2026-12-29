import { describe, expect, it, vi } from 'vitest';
import { CharacterService } from './character.service.js';

function characterService(summary: object | null) {
  const character = {
    id: 1102,
    promotions: [
      { ascension_level: 1, materials: [{ id: 9 }, { id: 8 }] },
      { ascension_level: 0, materials: [] },
    ],
    skills: [{ id: 110202 }, { id: 110201 }],
    skill_trees: [{ id: 1102002 }, { id: 1102001 }],
    ranks: [{ rank: 10 }, { rank: 2 }],
  };
  const builds = { patch: '3.8', light_cones: [], relic_sets: [] };
  const characterRepo = { findOne: vi.fn().mockResolvedValue(character) };
  const itemsRepo = { find: vi.fn() };
  const buildsService = {
    getForCharacter: vi.fn().mockResolvedValue(builds),
  };
  const summariesService = {
    getForCharacter: vi.fn().mockResolvedValue(summary),
  };
  const service = new CharacterService(
    characterRepo as never,
    itemsRepo as never,
    {} as never,
    {} as never,
    {} as never,
    buildsService as never,
    summariesService as never,
  );
  return {
    service,
    character,
    characterRepo,
    builds,
    buildsService,
    summariesService,
  };
}

describe('CharacterService.getById', () => {
  it('devuelve summary y builds tal como los entregan sus servicios', async () => {
    const summary = {
      pros: ['Mucho daño'],
      cons: ['Frágil'],
      patch: '3.8',
      updated_at: new Date('2026-12-24T00:00:00Z'),
    };
    const { service, character, builds, buildsService, summariesService } =
      characterService(summary);

    const result = await service.getById(1102);

    expect(result.summary).toBe(summary);
    expect(result.builds).toBe(builds);
    expect(buildsService.getForCharacter).toHaveBeenCalledWith(character);
    expect(summariesService.getForCharacter).toHaveBeenCalledWith(1102);
  });

  it('lee cada relación por separado y sin pedirle el orden a TypeORM, que ahí falla', async () => {
    const { service, characterRepo } = characterService(null);

    await service.getById(1102);

    const [options] = characterRepo.findOne.mock.calls[0];
    expect(options).toMatchObject({
      where: { id: 1102 },
      relationLoadStrategy: 'query',
    });
    expect(options).not.toHaveProperty('order');
  });

  it('devuelve las listas ordenadas', async () => {
    const { service } = characterService(null);

    const result = await service.getById(1102);

    expect(result.promotions).toEqual([
      { ascension_level: 0, materials: [] },
      { ascension_level: 1, materials: [{ id: 8 }, { id: 9 }] },
    ]);
    expect(result.skills).toEqual([{ id: 110201 }, { id: 110202 }]);
    expect(result.skill_trees).toEqual([{ id: 1102001 }, { id: 1102002 }]);
    expect(result.ranks).toEqual([{ rank: 2 }, { rank: 10 }]);
  });

  it('devuelve summary null si el personaje no tiene resumen', async () => {
    const { service } = characterService(null);

    const result = await service.getById(1102);

    expect(result).toHaveProperty('summary', null);
  });
});

describe('CharacterService.getFilteredAndPaginated', () => {
  function listService(rows: object[]) {
    const data = [
      { id: 1, name: 'Seele', max_sp: 120 },
      { id: 2, name: 'Acheron', max_sp: 9 },
      { id: 3, name: 'Nuevo', max_sp: 100 },
    ];
    const getRawMany = vi.fn().mockResolvedValue(rows);
    const qb: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const m of ['select', 'addSelect', 'where', 'andWhere', 'groupBy']) {
      qb[m] = vi.fn().mockReturnValue(qb);
    }
    qb.getRawMany = getRawMany;
    const createQueryBuilder = vi.fn().mockReturnValue(qb);
    const characterRepo = {
      findAndCount: vi.fn().mockResolvedValue([data, 25]),
      manager: { createQueryBuilder },
    };
    const service = new CharacterService(
      characterRepo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    return { service, characterRepo, createQueryBuilder };
  }

  const filas = [
    { character_id: 1, known: '4', gains: '2' },
    { character_id: 2, known: '4', gains: '0' },
  ];

  it('agrega uses_energy: con energía, sin energía y sin datos de combate', async () => {
    const { service } = listService(filas);

    const result = await service.getFilteredAndPaginated(2, 10);

    expect(result.data.map((c) => [c.id, c.uses_energy])).toEqual([
      [1, true],
      [2, false],
      [3, true],
    ]);
  });

  it('conserva los campos existentes y la meta, y hace una sola consulta extra', async () => {
    const { service, characterRepo, createQueryBuilder } = listService(filas);

    const result = await service.getFilteredAndPaginated(2, 10);

    expect(result.data[1]).toMatchObject({ id: 2, name: 'Acheron', max_sp: 9 });
    expect(result.meta).toEqual({ total: 25, page: 2, last_page: 3 });
    expect(characterRepo.findAndCount).toHaveBeenCalledWith({ where: {}, take: 10, skip: 10 });
    expect(createQueryBuilder).toHaveBeenCalledTimes(1);
  });
});
