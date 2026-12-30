import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AYUDA, ejecutarComando } from './comandos.js';

const CLAVE = 'Una-clave-larga-de-prueba1';

function usuarios(cuenta: { username: string | null } | null = null) {
  return {
    create: vi.fn().mockResolvedValue({
      id: 'uuid-1',
      email: 'a@b.com',
      role: 'user',
      is_active: true,
      token_version: 1,
    }),
    findByEmail: vi
      .fn()
      .mockResolvedValue(
        cuenta && { id: 'uuid-1', email: 'a@b.com', ...cuenta },
      ),
    changeRole: vi.fn().mockResolvedValue(undefined),
    changePassword: vi.fn().mockResolvedValue(undefined),
    activate: vi.fn().mockResolvedValue(undefined),
    deactivate: vi.fn().mockResolvedValue(undefined),
    asignarUsername: vi.fn().mockResolvedValue(undefined),
  };
}

const pedirClave = () => Promise.resolve(CLAVE);

async function error(llamada: Promise<unknown>): Promise<Error> {
  try {
    await llamada;
  } catch (e) {
    return e as Error;
  }
  throw new Error('Se esperaba un error');
}

describe('ejecutarComando (pnpm admin:usuario)', () => {
  it('crear pasa el nombre de usuario al alta', async () => {
    const users = usuarios();

    const salida = await ejecutarComando(
      { action: 'crear', email: 'a@b.com', role: 'user', username: 'ana_01' },
      users as never,
      pedirClave,
    );

    expect(users.create).toHaveBeenCalledWith({
      email: 'a@b.com',
      password: CLAVE,
      role: 'user',
      username: 'ana_01',
    });
    expect(salida).toBe(
      'Usuario creado: a@b.com (rol user, usuario ana_01, id uuid-1).',
    );
  });

  it('crear un admin sin nombre sigue funcionando', async () => {
    const users = usuarios();
    users.create.mockResolvedValue({
      id: 'uuid-1',
      email: 'a@b.com',
      role: 'admin',
      is_active: true,
      token_version: 1,
    });

    const salida = await ejecutarComando(
      { action: 'crear', email: 'a@b.com', role: 'admin' },
      users as never,
      pedirClave,
    );

    expect(users.create).toHaveBeenCalledWith({
      email: 'a@b.com',
      password: CLAVE,
      role: 'admin',
      username: undefined,
    });
    expect(salida).toBe(
      'Usuario creado: a@b.com (rol admin, sin nombre de usuario, id uuid-1).',
    );
  });

  it('usuario asigna el nombre a la cuenta del email (R39)', async () => {
    const users = usuarios({ username: null });

    const salida = await ejecutarComando(
      { action: 'usuario', email: 'a@b.com', username: 'jefa' },
      users as never,
      pedirClave,
    );

    expect(users.asignarUsername).toHaveBeenCalledWith('uuid-1', 'jefa');
    expect(salida).toBe('Nombre de usuario de a@b.com: jefa.');
  });

  it('rol --rol user sobre una cuenta sin nombre falla con un mensaje claro sin escribir', async () => {
    const users = usuarios({ username: null });

    const fallo = await error(
      ejecutarComando(
        { action: 'rol', email: 'a@b.com', role: 'user' },
        users as never,
        pedirClave,
      ),
    );

    expect(fallo).toBeInstanceOf(BadRequestException);
    expect(fallo.message).toBe(
      'La cuenta no tiene nombre de usuario y el rol user lo exige. Asignale uno antes: pnpm admin:usuario usuario --email a@b.com --usuario <nombre>',
    );
    expect(users.changeRole).not.toHaveBeenCalled();
  });

  it('rol cambia el rol como antes si la cuenta tiene nombre o pasa a admin', async () => {
    const conNombre = usuarios({ username: 'ana' });
    await expect(
      ejecutarComando(
        { action: 'rol', email: 'a@b.com', role: 'user' },
        conNombre as never,
        pedirClave,
      ),
    ).resolves.toBe('Rol de a@b.com: user.');
    expect(conNombre.changeRole).toHaveBeenCalledWith('uuid-1', 'user');

    const sinNombre = usuarios({ username: null });
    await expect(
      ejecutarComando(
        { action: 'rol', email: 'a@b.com', role: 'admin' },
        sinNombre as never,
        pedirClave,
      ),
    ).resolves.toBe('Rol de a@b.com: admin.');
  });

  it('clave, activar y desactivar siguen igual', async () => {
    const users = usuarios({ username: 'ana' });

    await expect(
      ejecutarComando(
        { action: 'clave', email: 'a@b.com' },
        users as never,
        pedirClave,
      ),
    ).resolves.toBe('Contraseña actualizada para a@b.com.');
    expect(users.changePassword).toHaveBeenCalledWith('uuid-1', CLAVE);
    await expect(
      ejecutarComando(
        { action: 'activar', email: 'a@b.com' },
        users as never,
        pedirClave,
      ),
    ).resolves.toBe('Cuenta activada: a@b.com.');
    await expect(
      ejecutarComando(
        { action: 'desactivar', email: 'a@b.com' },
        users as never,
        pedirClave,
      ),
    ).resolves.toBe('Cuenta desactivada: a@b.com.');
  });

  it('un email sin cuenta responde 404 sin escribir', async () => {
    const users = usuarios(null);

    const fallo = await error(
      ejecutarComando(
        { action: 'usuario', email: 'a@b.com', username: 'jefa' },
        users as never,
        pedirClave,
      ),
    );

    expect(fallo).toBeInstanceOf(NotFoundException);
    expect(fallo.message).toBe('No se encontró ningún usuario con ese email');
    expect(users.asignarUsername).not.toHaveBeenCalled();
  });

  it('la ayuda documenta el subcomando usuario y --usuario', () => {
    expect(AYUDA).toContain(
      'Uso: pnpm admin:usuario <subcomando> --email <email> [--rol user|admin] [--usuario <nombre>]',
    );
    expect(AYUDA).toMatch(
      /crear {7}Crea un usuario .*--usuario es obligatorio con el rol user/,
    );
    expect(AYUDA).toMatch(/usuario {5}Asigna o cambia el nombre de usuario/);
    expect(AYUDA).toContain('rol         Cambia el rol');
  });
});
