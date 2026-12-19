import { containsPattern, escapeLike } from './like.js';

describe('escapeLike', () => {
  it('escapa el porcentaje', () => {
    expect(escapeLike('50%')).toBe('50\\%');
  });

  it('escapa el guion bajo', () => {
    expect(escapeLike('a_b')).toBe('a\\_b');
  });

  it('escapa la barra invertida', () => {
    expect(escapeLike('a\\b')).toBe('a\\\\b');
  });

  it('escapa varios caracteres combinados', () => {
    expect(escapeLike('100%_\\x')).toBe('100\\%\\_\\\\x');
  });

  it('deja igual el texto sin comodines', () => {
    expect(escapeLike('Dan Heng')).toBe('Dan Heng');
  });

  it('devuelve vacío para un string vacío', () => {
    expect(escapeLike('')).toBe('');
  });
});

describe('containsPattern', () => {
  it('envuelve el texto con comodines', () => {
    expect(containsPattern('luz')).toBe('%luz%');
  });

  it('escapa el valor antes de envolverlo', () => {
    expect(containsPattern('50%_')).toBe('%50\\%\\_%');
  });

  it('con string vacío queda solo el patrón %%', () => {
    expect(containsPattern('')).toBe('%%');
  });
});
