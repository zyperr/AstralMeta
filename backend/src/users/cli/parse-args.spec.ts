import { describe, expect, it } from 'vitest';
import { parseAdminUserArgs } from './parse-args.js';

function errorMessage(argv: string[]): string {
  try {
    parseAdminUserArgs(argv);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('Se esperaba un error');
}

describe('parseAdminUserArgs', () => {
  it('muestra la ayuda sin argumentos o con --help', () => {
    expect(parseAdminUserArgs([])).toEqual({ action: 'help' });
    expect(parseAdminUserArgs(['--help'])).toEqual({ action: 'help' });
    expect(parseAdminUserArgs(['crear', '--help'])).toEqual({ action: 'help' });
  });

  it('crear usa el rol user por defecto y admite --rol', () => {
    expect(
      parseAdminUserArgs([
        'crear',
        '--email',
        'a@b.com',
        '--usuario',
        'Ana_01',
      ]),
    ).toEqual({
      action: 'crear',
      email: 'a@b.com',
      role: 'user',
      username: 'ana_01',
    });
    expect(
      parseAdminUserArgs(['crear', '--email', 'a@b.com', '--rol', 'admin']),
    ).toEqual({ action: 'crear', email: 'a@b.com', role: 'admin' });
    expect(
      parseAdminUserArgs([
        'crear',
        '--email',
        'a@b.com',
        '--rol',
        'admin',
        '--usuario',
        'jefa',
      ]),
    ).toEqual({
      action: 'crear',
      email: 'a@b.com',
      role: 'admin',
      username: 'jefa',
    });
  });

  it('crear con rol user exige --usuario (R39)', () => {
    expect(errorMessage(['crear', '--email', 'a@b.com'])).toBe(
      'Falta --usuario en "crear": una cuenta de rol user necesita nombre de usuario.',
    );
    expect(
      errorMessage(['crear', '--email', 'a@b.com', '--rol', 'user']),
    ).toContain('--usuario');
  });

  it('usuario asigna el nombre normalizado y exige --usuario (R39)', () => {
    expect(
      parseAdminUserArgs([
        'usuario',
        '--email',
        'a@b.com',
        '--usuario',
        ' Jefa ',
      ]),
    ).toEqual({ action: 'usuario', email: 'a@b.com', username: 'jefa' });
    expect(errorMessage(['usuario', '--email', 'a@b.com'])).toBe(
      'Falta --usuario en "usuario".',
    );
    expect(errorMessage(['usuario', '--usuario', 'jefa'])).toBe(
      'Falta --email en "usuario".',
    );
  });

  it.each([
    ['reservado', 'admin', 'Ese nombre de usuario está reservado.'],
    ['corto', 'ab', 'El nombre de usuario debe tener entre 3 y 20 caracteres.'],
    [
      'con caracteres inválidos',
      'secreto.visible',
      'El nombre de usuario solo admite letras, números, _ y -.',
    ],
  ])(
    'rechaza un nombre %s sin repetirlo (R8, R9)',
    (_caso, nombre, mensaje) => {
      for (const accion of ['usuario', 'crear']) {
        const message = errorMessage([
          accion,
          '--email',
          'a@b.com',
          '--usuario',
          nombre,
        ]);
        expect(message).toBe(mensaje);
        expect(message).not.toContain('secreto');
      }
    },
  );

  it('--usuario no se admite en clave, rol, activar ni desactivar', () => {
    expect(
      errorMessage(['clave', '--email', 'a@b.com', '--usuario', 'ana']),
    ).toBe('--usuario no se admite en "clave".');
    expect(
      errorMessage([
        'rol',
        '--email',
        'a@b.com',
        '--rol',
        'user',
        '--usuario',
        'ana',
      ]),
    ).toBe('--usuario no se admite en "rol".');
  });

  it('interpreta clave, rol, activar y desactivar', () => {
    for (const action of ['clave', 'activar', 'desactivar']) {
      expect(parseAdminUserArgs([action, '--email', 'a@b.com'])).toEqual({
        action,
        email: 'a@b.com',
      });
    }
    expect(
      parseAdminUserArgs(['rol', '--email', 'a@b.com', '--rol', 'admin']),
    ).toEqual({ action: 'rol', email: 'a@b.com', role: 'admin' });
  });

  it('rechaza una contraseña por opción sin repetir su valor', () => {
    for (const argv of [
      ['clave', '--email', 'a@b.com', '--password', 'secreto-visible'],
      ['clave', '--email', 'a@b.com', '--clave=secreto-visible'],
    ]) {
      const message = errorMessage(argv);
      expect(message).toContain('se pide de forma interactiva');
      expect(message).not.toContain('secreto-visible');
    }
  });

  it('rechaza argumentos sobrantes u opciones desconocidas sin repetirlos', () => {
    for (const argv of [
      ['clave', '--email', 'a@b.com', 'secreto-visible'],
      ['clave', '--email', 'a@b.com', '--secreto-visible'],
      ['secreto-visible'],
      ['crear', '--email', 'a@b.com', '--rol', 'secreto-visible'],
    ]) {
      expect(errorMessage(argv)).not.toContain('secreto-visible');
    }
  });

  it('exige --email, y --rol solo donde corresponde', () => {
    expect(errorMessage(['crear'])).toContain('--email');
    expect(errorMessage(['rol', '--email', 'a@b.com'])).toContain('--rol');
    expect(
      errorMessage(['activar', '--email', 'a@b.com', '--rol', 'admin']),
    ).toContain('--rol');
  });
});
