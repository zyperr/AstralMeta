import { describe, expect, it, vi } from 'vitest';
import { ContentStatusService } from './content-status.service.js';

const personaje = (id: number) => ({
  id,
  name: `Personaje ${id}`,
  rarity: 5,
  element: 'Quantum',
  path: 'Hunt',
  icon: `icon/character/${id}.png`,
});

function constructorDeConsulta(filas: object[]) {
  const consulta = {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    distinct: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    addGroupBy: vi.fn().mockReturnThis(),
    getRawMany: vi.fn().mockResolvedValue(filas),
  };
  return consulta;
}

function buildService(
  datos: {
    grupos?: object[];
    personajes?: object[];
    conBuild?: number[];
    conResumen?: number[];
  } = {},
) {
  const {
    grupos = [],
    personajes = [],
    conBuild = [],
    conResumen = [],
  } = datos;
  const tiers = constructorDeConsulta(grupos);
  const builds = constructorDeConsulta(
    conBuild.map((character_id) => ({ character_id })),
  );
  const tierRepo = { createQueryBuilder: vi.fn(() => tiers) };
  const characterRepo = { find: vi.fn().mockResolvedValue(personajes) };
  const buildRepo = { createQueryBuilder: vi.fn(() => builds) };
  const summaryRepo = {
    find: vi
      .fn()
      .mockResolvedValue(conResumen.map((character_id) => ({ character_id }))),
  };
  const service = new ContentStatusService(
    tierRepo as never,
    characterRepo as never,
    buildRepo as never,
    summaryRepo as never,
  );
  const consultas = () =>
    tiers.getRawMany.mock.calls.length +
    builds.getRawMany.mock.calls.length +
    characterRepo.find.mock.calls.length +
    summaryRepo.find.mock.calls.length;
  return { service, tiers, builds, characterRepo, summaryRepo, consultas };
}

describe('ContentStatusService.getStatus', () => {
  it('marca qué personajes tienen build y resumen, sin cambiar el orden', async () => {
    const { service } = buildService({
      personajes: [personaje(1310), personaje(1102), personaje(1001)],
      conBuild: [1102, 1001],
      conResumen: [1001],
    });

    const { characters } = await service.getStatus();

    expect(characters).toEqual([
      { ...personaje(1310), has_build: false, has_summary: false },
      { ...personaje(1102), has_build: true, has_summary: false },
      { ...personaje(1001), has_build: true, has_summary: true },
    ]);
  });

  it('con la base vacía devuelve los tres modos y ningún personaje', async () => {
    const { service } = buildService();

    const result = await service.getStatus();

    expect(result.characters).toEqual([]);
    expect(result.tiers.map((tier) => tier.mode)).toEqual([
      'MOC',
      'PURE_FICTION',
      'APOCALYPTIC_SHADOW',
    ]);
    expect(result.tiers[0]).toEqual({
      mode: 'MOC',
      patch: null,
      updatedAt: null,
      counts: { SS: 0, S: 0, A: 0, B: 0, C: 0 },
    });
  });

  it('pide los personajes por id descendente, solo con las columnas que devuelve', async () => {
    const { service, characterRepo, summaryRepo, builds } = buildService();

    await service.getStatus();

    expect(characterRepo.find).toHaveBeenCalledWith({
      select: {
        id: true,
        name: true,
        rarity: true,
        element: true,
        path: true,
        icon: true,
      },
      order: { id: 'DESC' },
    });
    expect(summaryRepo.find).toHaveBeenCalledWith({
      select: { character_id: true },
    });
    expect(builds.select).toHaveBeenCalledWith(
      'build.character_id',
      'character_id',
    );
    expect(builds.distinct).toHaveBeenCalledWith(true);
  });

  it('agrega los tiers en la base por modo, tier y parche', async () => {
    const { service, tiers } = buildService({
      grupos: [
        {
          mode: 'MOC',
          tier: 'SS',
          patch: '3.8',
          count: 5,
          updated_at: new Date('2026-05-01T10:00:00.000Z'),
        },
      ],
    });

    const { tiers: estado } = await service.getStatus();

    expect(tiers.addSelect).toHaveBeenCalledWith('COUNT(*)::int', 'count');
    expect(tiers.addSelect).toHaveBeenCalledWith(
      'MAX(tier.updated_at)',
      'updated_at',
    );
    expect(tiers.groupBy).toHaveBeenCalledWith('tier.mode');
    expect(tiers.addGroupBy.mock.calls).toEqual([
      ['tier.tier'],
      ['tier.patch'],
    ]);
    expect(estado[0]).toMatchObject({
      patch: '3.8',
      updatedAt: '2026-05-01T10:00:00.000Z',
      counts: { SS: 5 },
    });
  });

  it.each([1, 200])(
    'hace cuatro consultas con %i personajes',
    async (cantidad) => {
      const { service, consultas } = buildService({
        personajes: Array.from({ length: cantidad }, (_, i) =>
          personaje(i + 1),
        ),
      });

      await service.getStatus();

      expect(consultas()).toBe(4);
    },
  );
});
