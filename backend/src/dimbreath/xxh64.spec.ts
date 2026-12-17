import { xxh64, xxh64Key } from './xxh64.js';

describe('xxh64Key', () => {
  it('coincide con el vector de la cadena vacía', () => {
    expect(xxh64Key('')).toBe('17241709254077376921');
  });

  it('coincide con el vector oficial de "abc"', () => {
    expect(xxh64('abc')).toBe(0x44bc2cf5ad770999n);
    expect(xxh64Key('abc')).toBe('4952883123889572249');
  });

  it('calcula la clave de un texto de eidolón del TextMap', () => {
    expect(xxh64Key('AvatarRankDesc_110201')).toBe('7696819624037314585');
  });

  it('resuelve entradas de 32 bytes o más', () => {
    expect(xxh64Key('Nobody inspects the spammish repetition')).toBe(
      '18144624926692707313',
    );
  });
});
