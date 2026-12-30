import { describe, expect, it } from 'vitest';
import { motivoUsernameInvalido, normalizarUsername } from './username.js';

describe('normalizarUsername', () => {
  it('recorta y pasa a minúsculas', () => {
    expect(normalizarUsername('  Zyper_01 ')).toBe('zyper_01');
  });
});

describe('motivoUsernameInvalido (R8, R9)', () => {
  it.each(['abc', 'a'.repeat(20), 'zyper_01', 'mar-7th', '000'])(
    'acepta "%s"',
    (nombre) => {
      expect(motivoUsernameInvalido(nombre)).toBeNull();
    },
  );

  it.each([
    ['ab', 'El nombre de usuario debe tener entre 3 y 20 caracteres'],
    ['a'.repeat(21), 'El nombre de usuario debe tener entre 3 y 20 caracteres'],
    ['con espacio', 'El nombre de usuario solo admite letras, números, _ y -'],
    ['ñandú', 'El nombre de usuario solo admite letras, números, _ y -'],
    ['punto.x', 'El nombre de usuario solo admite letras, números, _ y -'],
  ])('rechaza "%s"', (nombre, motivo) => {
    expect(motivoUsernameInvalido(nombre)).toBe(motivo);
  });

  it.each(['admin', 'api', 'perfil', 'cuenta', 'ingresar', 'registro', 'astralmeta'])(
    'rechaza el reservado "%s"',
    (nombre) => {
      expect(motivoUsernameInvalido(nombre)).toBe(
        'Ese nombre de usuario está reservado',
      );
    },
  );

  it('la comparación con reservados es sobre el nombre ya normalizado', () => {
    expect(motivoUsernameInvalido(normalizarUsername('ADMIN'))).toBe(
      'Ese nombre de usuario está reservado',
    );
  });
});
