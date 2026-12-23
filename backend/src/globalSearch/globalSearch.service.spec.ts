import type { Repository } from 'typeorm';
import { SearchService, INDEX_TTL_MS } from './globalSearch.service.js';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import type { Character } from '../entities/character.entity.js';
import type { Item } from '../entities/items.entity.js';
import { PROGRESSION_SUBTYPES } from '../items/progression-subtypes.js';
import type { LightCones } from '../lightCones/lightCone.entity.js';

describe('SearchService.getIndex', () => {
  let characterFind: ReturnType<typeof vi.fn>;
  let lightConeFind: ReturnType<typeof vi.fn>;
  let itemFind: ReturnType<typeof vi.fn>;
  let service: SearchService;

  beforeEach(() => {
    characterFind = vi.fn().mockResolvedValue([
      {
        id: 1102,
        name: 'Seele',
        rarity: 5,
        icon: 'icon/character/1102.png',
        path: 'Rogue',
        element: 'Quantum',
      },
    ]);
    lightConeFind = vi.fn().mockResolvedValue([
      {
        id: 20000,
        name: 'Arrows',
        rarity: 3,
        icon: 'icon/light_cone/20000.png',
        path: 'Rogue',
      },
    ]);
    itemFind = vi.fn().mockResolvedValue([
      {
        id: 110101,
        name: 'Fragmento de prueba',
        rarity: 2,
        icon: 'icon/item/110101.png',
        subType: 'CommonMonsterDrop',
      },
    ]);
    service = new SearchService(
      { find: characterFind } as unknown as Repository<Character>,
      { find: lightConeFind } as unknown as Repository<LightCones>,
      { find: itemFind } as unknown as Repository<Item>,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mapea type y element correctamente', async () => {
    const index = await service.getIndex();

    expect(new Date(index.generatedAt).toISOString()).toBe(index.generatedAt);
    expect(index.items).toEqual([
      {
        type: 'character',
        id: 1102,
        name: 'Seele',
        rarity: 5,
        icon: 'icon/character/1102.png',
        path: 'Rogue',
        element: 'Quantum',
      },
      {
        type: 'lightCone',
        id: 20000,
        name: 'Arrows',
        rarity: 3,
        icon: 'icon/light_cone/20000.png',
        path: 'Rogue',
      },
      {
        type: 'material',
        id: 110101,
        name: 'Fragmento de prueba',
        rarity: 2,
        icon: toStarRailResUrl('icon/item/110101.png'),
        subType: 'CommonMonsterDrop',
      },
    ]);
    expect('element' in index.items[1]).toBe(false);
  });

  it('incluye los materiales de progresión sin path ni element', async () => {
    const index = await service.getIndex();
    const material = index.items[2];

    expect(material).toEqual({
      type: 'material',
      id: 110101,
      name: 'Fragmento de prueba',
      rarity: 2,
      icon: toStarRailResUrl('icon/item/110101.png'),
      subType: 'CommonMonsterDrop',
    });
    expect(material.icon).toMatch(/^https:\/\/.+icon\/item\/110101\.png$/);
    expect('path' in material).toBe(false);
    expect('element' in material).toBe(false);
  });

  it('consulta solo los ítems de subtipos de progresión', async () => {
    await service.getIndex();

    const { where } = itemFind.mock.calls[0][0];
    expect(where.subType.value).toEqual([...PROGRESSION_SUBTYPES]);
  });

  it('usa la caché en la segunda llamada', async () => {
    const first = await service.getIndex();
    const second = await service.getIndex();

    expect(second).toBe(first);
    expect(characterFind).toHaveBeenCalledTimes(1);
    expect(lightConeFind).toHaveBeenCalledTimes(1);
  });

  it('comparte la consulta entre pedidos simultáneos', async () => {
    await Promise.all([service.getIndex(), service.getIndex()]);

    expect(characterFind).toHaveBeenCalledTimes(1);
  });

  it('no cachea el error y reintenta', async () => {
    characterFind.mockRejectedValueOnce(new Error('falla'));

    await expect(service.getIndex()).rejects.toThrow('falla');
    const index = await service.getIndex();

    expect(index.items).toHaveLength(3);
    expect(characterFind).toHaveBeenCalledTimes(2);
  });

  it('vuelve a consultar al vencer el TTL o al invalidar', async () => {
    vi.useFakeTimers();
    await service.getIndex();
    vi.advanceTimersByTime(INDEX_TTL_MS + 1);
    await service.getIndex();
    expect(characterFind).toHaveBeenCalledTimes(2);

    service.invalidateIndex();
    await service.getIndex();
    expect(characterFind).toHaveBeenCalledTimes(3);
  });

  it('vuelve a consultar los tres repositorios tras invalidateIndex()', async () => {
    await service.getIndex();
    await service.getIndex();
    expect(characterFind).toHaveBeenCalledTimes(1);
    expect(lightConeFind).toHaveBeenCalledTimes(1);
    expect(itemFind).toHaveBeenCalledTimes(1);

    service.invalidateIndex();
    await service.getIndex();

    expect(characterFind).toHaveBeenCalledTimes(2);
    expect(lightConeFind).toHaveBeenCalledTimes(2);
    expect(itemFind).toHaveBeenCalledTimes(2);
  });
});

describe('SearchService.globalSearch', () => {
  it('devuelve listas vacías con menos de 2 caracteres', async () => {
    const find = vi.fn();
    const service = new SearchService(
      { find } as unknown as Repository<Character>,
      { find } as unknown as Repository<LightCones>,
      { find } as unknown as Repository<Item>,
    );

    expect(await service.globalSearch('a')).toEqual({
      characters: [],
      lightCones: [],
      materials: [],
    });
    expect(find).not.toHaveBeenCalled();
  });
});
