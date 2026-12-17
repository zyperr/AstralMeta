import { buildIntroMap, introHashesById } from './character-intro.js';

describe('introHashesById', () => {
  it('mapea id a hash y ignora filas sin hash', () => {
    const map = introHashesById([
      { ID: 1102, ItemBGDesc: { Hash: '13926276512027878662' } },
      { ID: 1014 },
    ]);
    expect(map.get(1102)).toBe('13926276512027878662');
    expect(map.has(1014)).toBe(false);
  });
});

describe('buildIntroMap', () => {
  const hashes = new Map([
    [1102, '13926276512027878662'],
    [1001, '5'],
    [1002, '6'],
  ]);
  const texts = new Map([
    ['13926276512027878662', 'Intro de Seele'],
    ['5', '   '],
  ]);

  it('resuelve intros y reporta faltantes', () => {
    const { intros, missing } = buildIntroMap(
      [1102, 1001, 1002, 1014],
      hashes,
      texts,
    );
    expect(intros.get(1102)).toBe('Intro de Seele');
    expect(intros.size).toBe(1);
    expect(missing).toEqual([1001, 1002, 1014]);
  });
});
