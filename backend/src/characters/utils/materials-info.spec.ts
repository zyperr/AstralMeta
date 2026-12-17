import { STAR_RAIL_RES_BASE_URL } from '../../common/star-rail-res.js';
import { buildMaterialsInfo, collectMaterialItemIds } from './materials-info.js';

describe('collectMaterialItemIds', () => {
  it('junta ids de promociones y rastros sin repetir', () => {
    const promotions = [
      { materials: [{ id: 1, quantity: 3, item_id: 2 }, { id: 2, quantity: 1, item_id: 101 }] },
      { materials: [{ id: 3, quantity: 5, item_id: 101 }] },
    ];
    const trees = [
      { levels: [{ materials: [{ item_id: 101, quantity: 1 }, { item_id: 202, quantity: 4 }] }] },
      { levels: [{ materials: [{ item_id: 2, quantity: 9 }] }] },
    ];
    expect(collectMaterialItemIds(promotions, trees).sort((a, b) => a - b)).toEqual([2, 101, 202]);
  });

  it('tolera rastros sin levels o sin materials', () => {
    const trees = [{}, { levels: null }, { levels: [{}, { materials: null }] }];
    expect(collectMaterialItemIds([{}, { materials: null }], trees)).toEqual([]);
    expect(collectMaterialItemIds(null, undefined)).toEqual([]);
  });

  it('ignora valores que no son enteros finitos', () => {
    const promotions = [
      { materials: [{ item_id: NaN }, { item_id: Infinity }, { item_id: 1.5 }, { item_id: '7' }, { item_id: 8 }] },
    ];
    expect(collectMaterialItemIds(promotions, [])).toEqual([8]);
  });
});

describe('buildMaterialsInfo', () => {
  it('arma el diccionario y manda a missing los ids que no vinieron', () => {
    const { info, missing } = buildMaterialsInfo(
      [2, 101, 999],
      [
        { id: 2, name: 'Créditos', rarity: 4, icon: 'icon/item/2.png' },
        { id: 101, name: 'Libro', rarity: 3, icon: 'icon/item/101.png' },
      ],
    );
    expect(Object.keys(info)).toEqual(['2', '101']);
    expect(info[2].name).toBe('Créditos');
    expect(info[999]).toBeUndefined();
    expect(missing).toEqual([999]);
  });

  it('normaliza el icono relativo y respeta el ya completo', () => {
    const full = `${STAR_RAIL_RES_BASE_URL}icon/item/101.png`;
    const { info } = buildMaterialsInfo(
      [2, 101, 5],
      [
        { id: 2, name: 'A', rarity: 1, icon: 'icon/item/2.png' },
        { id: 101, name: 'B', rarity: 2, icon: full },
        { id: 5, name: 'C', rarity: 3, icon: '' },
      ],
    );
    expect(info[2].icon).toBe(`${STAR_RAIL_RES_BASE_URL}icon/item/2.png`);
    expect(info[101].icon).toBe(full);
    expect(info[5].icon).toBeNull();
  });
});
