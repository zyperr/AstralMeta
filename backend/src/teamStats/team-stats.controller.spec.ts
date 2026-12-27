import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  CharacterTeamsController,
  TeamStatsController,
} from './team-stats.controller.js';

describe('TeamStatsController', () => {
  it('R6: invalida la caché team-stats de la web después del sync', async () => {
    const order: string[] = [];
    const service = {
      sync: vi.fn(async () => {
        order.push('sync');
        return { message: 'ok' };
      }),
    };
    const webCache = {
      revalidate: vi.fn(async () => {
        order.push('revalidate');
        return true;
      }),
    };
    const controller = new TeamStatsController(
      service as never,
      webCache as never,
    );

    await expect(controller.sync()).resolves.toEqual({ message: 'ok' });

    expect(webCache.revalidate).toHaveBeenCalledWith(['team-stats']);
    expect(order).toEqual(['sync', 'revalidate']);
  });

  it('R6: si el sync falla no invalida la caché y el error sale tal cual', async () => {
    const error = new HttpException('fuente caída', 502);
    const service = { sync: vi.fn().mockRejectedValue(error) };
    const webCache = { revalidate: vi.fn() };
    const controller = new TeamStatsController(
      service as never,
      webCache as never,
    );

    await expect(controller.sync()).rejects.toBe(error);
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });
});

describe('CharacterTeamsController', () => {
  it('R7: delega en el servicio con el ID de la ruta', async () => {
    const service = {
      getForCharacter: vi.fn().mockResolvedValue({ groups: [] }),
    };
    const controller = new CharacterTeamsController(service as never);

    await expect(controller.getTeams({ id: 1407 })).resolves.toEqual({
      groups: [],
    });
    expect(service.getForCharacter).toHaveBeenCalledWith(1407);
  });
});
