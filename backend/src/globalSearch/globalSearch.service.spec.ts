import type { Repository } from 'typeorm';
import { SearchService, INDEX_TTL_MS } from './globalSearch.service.js';
import type { Character } from '../entities/character.entity.js';
import type { LightCones } from '../lightCones/lightCone.entity.js';

describe('SearchService.getIndex', () => {
  let characterFind: ReturnType<typeof vi.fn>;
  let lightConeFind: ReturnType<typeof vi.fn>;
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
    service = new SearchService(
      { find: characterFind } as unknown as Repository<Character>,
      { find: lightConeFind } as unknown as Repository<LightCones>,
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
    ]);
    expect('element' in index.items[1]).toBe(false);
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

    expect(index.items).toHaveLength(2);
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
});

describe('SearchService.globalSearch', () => {
  it('devuelve listas vacías con menos de 2 caracteres', async () => {
    const find = vi.fn();
    const service = new SearchService(
      { find } as unknown as Repository<Character>,
      { find } as unknown as Repository<LightCones>,
    );

    expect(await service.globalSearch('a')).toEqual({
      characters: [],
      lightCones: [],
    });
    expect(find).not.toHaveBeenCalled();
  });
});
