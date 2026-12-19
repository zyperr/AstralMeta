import {
  extractTextMapEntries,
  parseHashesAsStrings,
  textMapKey,
} from './text-map.js';

describe('extractTextMapEntries', () => {
  it('encuentra claves de 64 bits exactas', () => {
    const raw = '{"13926276512027878662":"Hola","1":"Otro"}';
    const result = extractTextMapEntries(raw, ['13926276512027878662']);
    expect(result.get('13926276512027878662')).toBe('Hola');
  });

  it('desescapa comillas, barras y unicode', () => {
    const raw = '{"10":"Dice \\"hola\\" a la \\\\ caf\\u00e9"}';
    expect(extractTextMapEntries(raw, ['10']).get('10')).toBe(
      'Dice "hola" a la \\ café',
    );
  });

  it('convierte el \\\\n del archivo en un salto de línea real', () => {
    const raw = '{"10":"Línea uno.\\\\nLínea dos."}';
    expect(extractTextMapEntries(raw, ['10']).get('10')).toBe(
      'Línea uno.\nLínea dos.',
    );
  });

  it('no devuelve claves no pedidas ni inexistentes', () => {
    const raw = '{"1":"a","2":"b","3":"c"}';
    const result = extractTextMapEntries(raw, ['2', '99']);
    expect([...result.keys()]).toEqual(['2']);
  });

  it('devuelve un Map vacío si no se pide nada', () => {
    expect(extractTextMapEntries('{"1":"a"}', []).size).toBe(0);
  });
});

describe('parseHashesAsStrings', () => {
  it('conserva el hash de 64 bits exacto como string', () => {
    const raw = '[{"ID":1102,"ItemBGDesc":{"Hash": 13926276512027878662}}]';
    const rows = parseHashesAsStrings(raw) as {
      ID: number;
      ItemBGDesc: { Hash: string };
    }[];
    expect(rows[0].ItemBGDesc.Hash).toBe('13926276512027878662');
    expect(rows[0].ID).toBe(1102);
  });
});

describe('parseHashesAsStrings con signo', () => {
  it('conserva un hash negativo como string', () => {
    const raw = '[{"Name":{"Hash": -4611686018427387904}}]';
    const rows = parseHashesAsStrings(raw) as { Name: { Hash: string } }[];
    expect(rows[0].Name.Hash).toBe('-4611686018427387904');
  });
});

describe('textMapKey', () => {
  it('deja igual un hash positivo', () => {
    expect(textMapKey('13926276512027878662')).toBe('13926276512027878662');
  });

  it('convierte un hash negativo a su equivalente sin signo', () => {
    expect(textMapKey('-1')).toBe('18446744073709551615');
    expect(textMapKey('-4611686018427387904')).toBe('13835058055282163712');
  });
});
