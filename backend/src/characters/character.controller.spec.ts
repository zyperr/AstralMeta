import { CharacterController } from './character.controller.js';
import type { CharacterService } from './character.service.js';
import type { SearchService } from '../globalSearch/globalSearch.service.js';
import type { WebCacheService } from '../webCache/web-cache.service.js';

describe('CharacterController.syncData', () => {
  let sync: ReturnType<typeof vi.fn>;
  let invalidateIndex: ReturnType<typeof vi.fn>;
  let revalidate: ReturnType<typeof vi.fn>;
  let controller: CharacterController;

  beforeEach(() => {
    sync = vi.fn();
    invalidateIndex = vi.fn();
    revalidate = vi.fn().mockResolvedValue(undefined);
    controller = new CharacterController(
      { syncCharactersFromApi: sync } as unknown as CharacterService,
      { revalidate } as unknown as WebCacheService,
      { invalidateIndex } as unknown as SearchService,
    );
  });

  it('invalida el índice antes de revalidar la web y devuelve el resultado del sync', async () => {
    const resultado = { message: 'Personajes sincronizados' };
    sync.mockResolvedValue(resultado);

    await expect(controller.syncData()).resolves.toBe(resultado);

    expect(invalidateIndex).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledWith(['characters', 'search-index', 'tiers']);
    expect(invalidateIndex.mock.invocationCallOrder[0]).toBeLessThan(
      revalidate.mock.invocationCallOrder[0],
    );
  });

  it('no invalida el índice ni revalida si el sync falla', async () => {
    sync.mockRejectedValue(new Error('falla del sync'));

    await expect(controller.syncData()).rejects.toThrow('falla del sync');

    expect(invalidateIndex).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });
});
