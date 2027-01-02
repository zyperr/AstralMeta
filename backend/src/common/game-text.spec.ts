import { describe, expect, it } from 'vitest';
import { resolveGender } from './game-text.js';

describe('resolveGender', () => {
  it('deja la forma masculina de cada par', () => {
    expect(resolveGender('Salvado{F#ra}{M#r} que reforja el mundo')).toBe(
      'Salvador que reforja el mundo',
    );
    expect(resolveGender('Capucha {F#de la}{M#del} salvado{F#ra}{M#r}')).toBe(
      'Capucha del salvador',
    );
  });

  it('no depende del orden del par', () => {
    expect(resolveGender('salvado{M#r}{F#ra}')).toBe('salvador');
  });

  it('no toca un texto sin marcas ni las otras marcas del juego', () => {
    expect(resolveGender('Casco de {NICKNAME} #1[i]%')).toBe(
      'Casco de {NICKNAME} #1[i]%',
    );
  });
});
