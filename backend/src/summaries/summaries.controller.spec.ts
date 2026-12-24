import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { AdminApiKeyGuard } from '../auth/admin-api-key.guard.js';
import type { WebCacheService } from '../webCache/web-cache.service.js';
import { SummariesController } from './summaries.controller.js';
import type { SummariesService } from './summaries.service.js';

const dto = { pros: ['Mucho daño'], cons: [], patch: '3.8' };

function buildController() {
  const replaceForCharacter = vi.fn();
  const revalidate = vi.fn().mockResolvedValue(true);
  const controller = new SummariesController(
    { replaceForCharacter } as unknown as SummariesService,
    { revalidate } as unknown as WebCacheService,
  );
  return { controller, replaceForCharacter, revalidate };
}

describe('SummariesController.replace', () => {
  it('revalida después de guardar y devuelve el resumen', async () => {
    const { controller, replaceForCharacter, revalidate } = buildController();
    const summary = { ...dto, updated_at: new Date() };
    replaceForCharacter.mockResolvedValue(summary);

    await expect(controller.replace({ id: 1102 }, dto)).resolves.toEqual({
      summary,
    });
    expect(replaceForCharacter).toHaveBeenCalledWith(1102, dto);
    expect(revalidate).toHaveBeenCalledWith(['characters']);
    expect(replaceForCharacter.mock.invocationCallOrder[0]).toBeLessThan(
      revalidate.mock.invocationCallOrder[0],
    );
  });

  it('devuelve { summary: null } al vaciar', async () => {
    const { controller, replaceForCharacter } = buildController();
    replaceForCharacter.mockResolvedValue(null);

    await expect(controller.replace({ id: 1102 }, dto)).resolves.toEqual({
      summary: null,
    });
  });

  it('no revalida si guardar falla', async () => {
    const { controller, replaceForCharacter, revalidate } = buildController();
    replaceForCharacter.mockRejectedValue(new Error('falla al guardar'));

    await expect(controller.replace({ id: 1102 }, dto)).rejects.toThrow(
      'falla al guardar',
    );
    expect(revalidate).not.toHaveBeenCalled();
  });

  it('exige la clave de administrador', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      SummariesController.prototype.replace,
    ) as unknown[];

    expect(guards).toContain(AdminApiKeyGuard);
  });
});
