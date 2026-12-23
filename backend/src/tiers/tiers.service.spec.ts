import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CharacterTier } from './character-tier.entity.js';
import { TiersService } from './tiers.service.js';

function buildService(foundCharacterIds: number[] = []) {
  const tierRepo = { find: vi.fn().mockResolvedValue([]) };
  const characterRepo = {
    find: vi.fn().mockResolvedValue(foundCharacterIds.map((id) => ({ id }))),
  };
  const manager = {
    delete: vi.fn().mockResolvedValue(undefined),
    create: vi.fn((_entity: unknown, data: object) => data),
    save: vi.fn().mockResolvedValue(undefined),
  };
  const dataSource = {
    transaction: vi.fn(async (work: (m: typeof manager) => Promise<void>) =>
      work(manager),
    ),
  };
  const service = new TiersService(
    tierRepo as never,
    characterRepo as never,
    dataSource as never,
  );
  return { service, tierRepo, characterRepo, manager, dataSource };
}

describe('TiersService.replaceMode', () => {
  it('lanza NotFoundException si falta un personaje y no abre la transacción', async () => {
    const { service, dataSource } = buildService([1102]);

    const call = service.replaceMode('MOC', {
      patch: '3.8',
      entries: [
        { characterId: 1102, tier: 'S', position: 1 },
        { characterId: 9999, tier: 'S', position: 2 },
        { characterId: 8888, tier: 'A', position: 1 },
      ],
    });

    await expect(call).rejects.toThrow(NotFoundException);
    await expect(call).rejects.toThrow(
      'No se encontraron personajes con los ID: 9999, 8888',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('lanza BadRequestException con duplicados sin consultar personajes', async () => {
    const { service, characterRepo, dataSource } = buildService([1102]);

    await expect(
      service.replaceMode('MOC', {
        patch: '3.8',
        entries: [
          { characterId: 1102, tier: 'S', position: 1 },
          { characterId: 1102, tier: 'A', position: 1 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(characterRepo.find).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('borra el modo e inserta las filas nuevas dentro de la transacción', async () => {
    const { service, tierRepo, manager, dataSource } = buildService([1102, 1205]);
    tierRepo.find.mockResolvedValue([
      {
        mode: 'MOC',
        tier: 'SS',
        position: 1,
        patch: '3.8',
        updated_at: new Date('2026-12-10T00:00:00.000Z'),
        character: {
          id: 1102,
          name: 'Seele',
          rarity: 5,
          element: 'Quantum',
          path: 'Hunt',
          icon: 'i',
          preview: 'p',
        },
      },
    ]);

    const result = await service.replaceMode('MOC', {
      patch: '3.8',
      entries: [
        { characterId: 1102, tier: 'SS', position: 1 },
        { characterId: 1205, tier: 'S', position: 1 },
      ],
    });

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(CharacterTier, { mode: 'MOC' });
    expect(manager.save).toHaveBeenCalledWith(CharacterTier, [
      { character_id: 1102, mode: 'MOC', tier: 'SS', position: 1, patch: '3.8' },
      { character_id: 1205, mode: 'MOC', tier: 'S', position: 1, patch: '3.8' },
    ]);
    expect(manager.delete.mock.invocationCallOrder[0]).toBeLessThan(
      manager.save.mock.invocationCallOrder[0],
    );
    expect(tierRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mode: 'MOC' } }),
    );
    expect(result.mode).toBe('MOC');
    expect(result.patch).toBe('3.8');
    expect(result.entries).toHaveLength(1);
  });

  it('con lista vacía borra el modo y no inserta nada', async () => {
    const { service, characterRepo, manager } = buildService();

    const result = await service.replaceMode('PURE_FICTION', {
      patch: '3.8',
      entries: [],
    });

    expect(characterRepo.find).not.toHaveBeenCalled();
    expect(manager.delete).toHaveBeenCalledWith(CharacterTier, {
      mode: 'PURE_FICTION',
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(result).toEqual({
      mode: 'PURE_FICTION',
      patch: null,
      updatedAt: null,
      entries: [],
    });
  });
});
