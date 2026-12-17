import { parseAvatarExpItems, parseExpTypeRows } from './exp-parsers.js';

describe('parseExpTypeRows', () => {
  it('deja exp en null cuando la fila no trae Exp (último nivel)', () => {
    const result = parseExpTypeRows([
      { TypeID: 1, Level: 99, Exp: 5000 },
      { TypeID: 1, Level: 100 },
    ]);
    expect(result).toEqual([
      { type_id: 1, level: 99, exp: 5000 },
      { type_id: 1, level: 100, exp: null },
    ]);
  });

  it('conserva separados los distintos TypeID', () => {
    const result = parseExpTypeRows([
      { TypeID: 1, Level: 1, Exp: 200 },
      { TypeID: 2, Level: 1, Exp: 300 },
    ]);
    expect(result).toEqual([
      { type_id: 1, level: 1, exp: 200 },
      { type_id: 2, level: 1, exp: 300 },
    ]);
  });

  it('descarta filas inválidas', () => {
    const result = parseExpTypeRows([
      { Level: 1, Exp: 200 },
      { TypeID: 1, Exp: 200 },
      { TypeID: '1', Level: 2, Exp: 200 },
      null,
      { TypeID: 1, Level: 3, Exp: 400 },
    ]);
    expect(result).toEqual([{ type_id: 1, level: 3, exp: 400 }]);
  });

  it('deduplica por (type_id, level)', () => {
    const result = parseExpTypeRows([
      { TypeID: 1, Level: 1, Exp: 200 },
      { TypeID: 1, Level: 1, Exp: 250 },
    ]);
    expect(result).toEqual([{ type_id: 1, level: 1, exp: 250 }]);
  });

  it('devuelve null si la entrada no es un array', () => {
    expect(parseExpTypeRows(null)).toBeNull();
    expect(parseExpTypeRows({})).toBeNull();
    expect(parseExpTypeRows('x')).toBeNull();
  });
});

describe('parseAvatarExpItems', () => {
  it('convierte los libros y asigna el type_id por defecto 1', () => {
    expect(
      parseAvatarExpItems([
        { ItemID: 211, Exp: 1000 },
        { ItemID: 212, Exp: 5000 },
      ]),
    ).toEqual([
      { item_id: 211, exp: 1000, type_id: 1 },
      { item_id: 212, exp: 5000, type_id: 1 },
    ]);
  });

  it('acepta otro type_id', () => {
    expect(parseAvatarExpItems([{ ItemID: 1, Exp: 10 }], 2)).toEqual([
      { item_id: 1, exp: 10, type_id: 2 },
    ]);
  });

  it('descarta filas inválidas', () => {
    expect(
      parseAvatarExpItems([{ ItemID: 211 }, { Exp: 5 }, undefined, { ItemID: 213, Exp: 20000 }]),
    ).toEqual([{ item_id: 213, exp: 20000, type_id: 1 }]);
  });

  it('devuelve null si la entrada no es un array', () => {
    expect(parseAvatarExpItems(undefined)).toBeNull();
    expect(parseAvatarExpItems({ a: 1 })).toBeNull();
  });
});
