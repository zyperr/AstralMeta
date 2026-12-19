import {
  buildDescriptionMap,
  descriptionHashesById,
} from './item-descriptions.js';

describe('descriptionHashesById', () => {
  const rows = [
    { ID: 1, ItemDesc: { Hash: '111' } },
    { ID: 2, ItemDesc: { Hash: '222' } },
    { ID: 3 },
    { ID: 4, ItemDesc: { Hash: '' } },
    { ID: 5, ItemDesc: { Hash: '555' } },
    null,
    { ItemDesc: { Hash: '999' } },
  ];

  it('devuelve solo los ids pedidos que tienen ItemDesc', () => {
    const result = descriptionHashesById(rows, new Set([1, 3, 4, 6]));
    expect([...result]).toEqual([[1, '111']]);
  });

  it('ignora filas inválidas', () => {
    expect(descriptionHashesById(rows, new Set([2, 5])).size).toBe(2);
  });

  it('devuelve un mapa vacío si la entrada no es un array', () => {
    expect(descriptionHashesById({ ID: 1 }, new Set([1])).size).toBe(0);
    expect(descriptionHashesById(null, new Set([1])).size).toBe(0);
  });
});

describe('buildDescriptionMap', () => {
  it('resuelve con el TextMap, hace trim y deja las etiquetas del juego', () => {
    const hashes = new Map([
      [1, '111'],
      [2, '222'],
      [3, '333'],
      [4, '444'],
    ]);
    const textMap = new Map([
      ['111', '  Texto <unbreak>1</unbreak>\nlinea  '],
      ['222', '   '],
      ['333', ''],
    ]);
    const result = buildDescriptionMap(hashes, textMap);
    expect([...result]).toEqual([[1, 'Texto <unbreak>1</unbreak>\nlinea']]);
  });

  it('convierte hashes con signo a su clave sin signo', () => {
    const hashes = new Map([[7, '-1']]);
    const textMap = new Map([['18446744073709551615', 'ok']]);
    expect(buildDescriptionMap(hashes, textMap).get(7)).toBe('ok');
  });
});
