import { LightConesController } from './lightCone.controller.js';
import type { LightConesService } from './lightCone.service.js';
import type { SearchService } from '../globalSearch/globalSearch.service.js';
import type { WebCacheService } from '../webCache/web-cache.service.js';

describe('LightConesController.syncLightCones', () => {
  let sync: ReturnType<typeof vi.fn>;
  let invalidateIndex: ReturnType<typeof vi.fn>;
  let revalidate: ReturnType<typeof vi.fn>;
  let controller: LightConesController;

  beforeEach(() => {
    sync = vi.fn();
    invalidateIndex = vi.fn();
    revalidate = vi.fn().mockResolvedValue(undefined);
    controller = new LightConesController(
      { syncLightConesData: sync } as unknown as LightConesService,
      { revalidate } as unknown as WebCacheService,
      { invalidateIndex } as unknown as SearchService,
    );
  });

  it('invalida el índice antes de revalidar la web y devuelve el resultado del sync', async () => {
    const resultado = { message: 'Conos de luz sincronizados' };
    sync.mockResolvedValue(resultado);

    await expect(controller.syncLightCones()).resolves.toBe(resultado);

    expect(invalidateIndex).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledWith(['light-cones', 'search-index']);
    expect(invalidateIndex.mock.invocationCallOrder[0]).toBeLessThan(
      revalidate.mock.invocationCallOrder[0],
    );
  });

  it('no invalida el índice ni revalida si el sync falla', async () => {
    sync.mockRejectedValue(new Error('falla del sync'));

    await expect(controller.syncLightCones()).rejects.toThrow('falla del sync');

    expect(invalidateIndex).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });
});
