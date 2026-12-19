import { groupLocationsByDomain } from './domain-locations.js';

describe('groupLocationsByDomain', () => {
  it('agrupa por dominio y ordena por mundo y zona', () => {
    const grouped = groupLocationsByDomain([
      { domain_id: 1, world: 'Jarilo-VI', area: 'Zona B' },
      { domain_id: 1, world: 'Estación Espacial Herta', area: 'Zona de almacén' },
      { domain_id: 1, world: 'Jarilo-VI', area: 'Zona A' },
      { domain_id: 2, world: 'Colonipenal', area: 'El Reverie' },
    ]);
    expect(grouped.get(1)).toEqual([
      { world: 'Estación Espacial Herta', area: 'Zona de almacén' },
      { world: 'Jarilo-VI', area: 'Zona A' },
      { world: 'Jarilo-VI', area: 'Zona B' },
    ]);
    expect(grouped.get(2)).toEqual([{ world: 'Colonipenal', area: 'El Reverie' }]);
    expect(grouped.get(3)).toBeUndefined();
  });
});
