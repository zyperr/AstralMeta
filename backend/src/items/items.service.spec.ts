import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ItemsService } from './items.service.js';

function createService(options: {
  item?: Record<string, unknown> | null;
  characterRows?: Record<string, unknown>[];
}) {
  const qb = {
    innerJoin: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    distinct: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    getRawMany: vi.fn().mockResolvedValue(options.characterRows ?? []),
  };

  const itemsRepository = {
    findOne: vi.fn().mockResolvedValue(options.item ?? null),
  };
  const promotionMaterialRepository = {
    createQueryBuilder: vi.fn().mockReturnValue(qb),
  };
  const domainItemRepository = { find: vi.fn().mockResolvedValue([]) };
  const enemyItemRepository = { find: vi.fn().mockResolvedValue([]) };
  const domainStageRepository = { find: vi.fn().mockResolvedValue([]) };
  const domainLocationRepository = { find: vi.fn().mockResolvedValue([]) };
  const domainEnemyRepository = { find: vi.fn().mockResolvedValue([]) };

  const service = new ItemsService(
    itemsRepository as never,
    promotionMaterialRepository as never,
    domainItemRepository as never,
    enemyItemRepository as never,
    domainStageRepository as never,
    domainLocationRepository as never,
    domainEnemyRepository as never,
  );

  return { service, qb, promotionMaterialRepository };
}

describe('ItemsService.getItemById', () => {
  it('lanza NotFoundException si el ítem no existe', async () => {
    const { service } = createService({ item: null });
    await expect(service.getItemById(999999)).rejects.toThrow(NotFoundException);
  });

  it('devuelve los personajes que usan el material en ascensiones con URLs normalizadas', async () => {
    const { service, qb } = createService({
      item: {
        id: 110406,
        name: 'Hierro forjado del Vacío',
        type: 'Material',
        subType: 'AvatarRank',
        rarity: 4,
        icon: 'icon/item/110406.png',
        comeFrom: [],
        description: null,
      },
      characterRows: [
        {
          id: '1102',
          name: 'Seele',
          rarity: '5',
          path: 'Rogue',
          element: 'Quantum',
          icon: 'icon/character/1102.png',
          alt_icon: null,
        },
        {
          id: 8001,
          name: '{NICKNAME}',
          rarity: 5,
          path: 'Warrior',
          element: 'Physical',
          icon: 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/8001.png',
          alt_icon: 'icon/character/8002.png',
        },
      ],
    });

    const result = await service.getItemById(110406);

    expect(qb.where).toHaveBeenCalledWith('pm.item_id = :itemId', { itemId: 110406 });
    expect(qb.distinct).toHaveBeenCalledWith(true);
    expect(result.characters).toEqual([
      {
        id: 1102,
        name: 'Seele',
        rarity: 5,
        path: 'Rogue',
        element: 'Quantum',
        icon: 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/1102.png',
        alt_icon: null,
      },
      {
        id: 8001,
        name: '{NICKNAME}',
        rarity: 5,
        path: 'Warrior',
        element: 'Physical',
        icon: 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/8001.png',
        alt_icon: 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/8002.png',
      },
    ]);
  });
});
