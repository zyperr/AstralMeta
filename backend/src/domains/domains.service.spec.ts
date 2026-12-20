import { describe, expect, it, vi } from 'vitest';
import { DomainsService } from './domains.service.js';

describe('DomainsService.getItemSources', () => {
  it('agrupa dominios y ubicaciones por item_id', async () => {
    const domainItemRepo = {
      find: vi.fn().mockResolvedValue([
        {
          item_id: 110406,
          domain_id: 1101,
          domain: {
            id: 1101,
            name: 'Sombra estancada: Forma del cuanto',
            type: 'STAGNANT_SHADOW',
          },
        },
        {
          item_id: 211,
          domain_id: 1001,
          domain: {
            id: 1001,
            name: 'Cáliz (oro): Flor de los recuerdos',
            type: 'CALYX_GOLDEN',
          },
        },
        {
          item_id: 211,
          domain_id: 1011,
          domain: {
            id: 1011,
            name: 'Cáliz (oro): Flor de los recuerdos',
            type: 'CALYX_GOLDEN',
          },
        },
      ]),
    };

    const domainLocationRepo = {
      find: vi.fn().mockResolvedValue([
        { domain_id: 1001, world: 'Jarilo-VI', area: 'Afueras' },
        { domain_id: 1011, world: 'El Luofu de Xianzhou', area: 'Comisión de Artesanía' },
      ]),
    };

    const service = new DomainsService(
      {} as never,
      domainItemRepo as never,
      domainLocationRepo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const result = await service.getItemSources();

    expect(result).toEqual({
      items: {
        110406: [
          {
            id: 1101,
            name: 'Sombra estancada: Forma del cuanto',
            type: 'STAGNANT_SHADOW',
            locations: [],
          },
        ],
        211: [
          {
            id: 1001,
            name: 'Cáliz (oro): Flor de los recuerdos',
            type: 'CALYX_GOLDEN',
            locations: [{ world: 'Jarilo-VI', area: 'Afueras' }],
          },
          {
            id: 1011,
            name: 'Cáliz (oro): Flor de los recuerdos',
            type: 'CALYX_GOLDEN',
            locations: [
              { world: 'El Luofu de Xianzhou', area: 'Comisión de Artesanía' },
            ],
          },
        ],
      },
    });
  });
});
