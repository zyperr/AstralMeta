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
    expect(parseAdminUserArgs(['crear', '--email', 'a@b.com'])).toEqual({
      action: 'crear',
      email: 'a@b.com',
      role: 'user',
    });
    expect(
      parseAdminUserArgs(['crear', '--email', 'a@b.com', '--rol', 'admin']),
    ).toEqual({ action: 'crear', email: 'a@b.com', role: 'admin' });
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
