import { inspect } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  IsNull,
  LessThan,
  LessThanOrEqual,
  Not,
  Or,
  QueryFailedError,
} from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { UserIdentity } from './user-identity.entity.js';
import { User } from './user.entity.js';
import { UsersService } from './users.service.js';

const HASH = '$2b$12$hashdeprueba';
const PASSWORD = 'Contraseña-larga1';

function buildService() {
  const repo = {
    insert: vi.fn().mockResolvedValue({
      generatedMaps: [
        { id: 'uuid-1', role: 'user', is_active: true, token_version: 1 },
      ],
    }),
    findOne: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const passwords = { hash: vi.fn().mockResolvedValue(HASH) };
  const service = new UsersService(repo as never, passwords as never);
  return { service, repo, passwords };
}

/** Error de PostgreSQL tal como lo entrega TypeORM: con el hash adentro. */
function databaseError(code: string, constraint?: string) {
  const driverError = Object.assign(new Error('fallo de la base'), {
    code,
    constraint,
    detail: `Failing row contains (${HASH})`,
  });
  return new QueryFailedError('INSERT INTO "users"', [HASH], driverError);
}

async function captureError(call: Promise<unknown>): Promise<Error> {
  try {
    await call;
  } catch (error) {
    return error as Error;
  }
  throw new Error('Se esperaba un error');
}

/** Cambios enviados en el único UPDATE, con las expresiones SQL evaluadas. */
function singleUpdate(repo: ReturnType<typeof buildService>['repo']) {
  expect(repo.update).toHaveBeenCalledTimes(1);
  expect(repo.findOne).not.toHaveBeenCalled();
  const [criteria, values] = repo.update.mock.calls[0];
  return {
    criteria,
    values: Object.fromEntries(
      Object.entries(values as Record<string, unknown>).map(([key, value]) => [
        key,
        typeof value === 'function' ? `SQL ${value()}` : value,
      ]),
    ),
  };
}

describe('UsersService.create', () => {
  it('inserta el email normalizado con rol user y devuelve el usuario sin hash', async () => {
    const { service, repo, passwords } = buildService();

    const user = await service.create({
      email: '  Ana@Example.COM ',
      password: PASSWORD,
      username: 'ana_01',
    });

    expect(passwords.hash).toHaveBeenCalledWith(PASSWORD);
    expect(repo.insert).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password_hash: HASH,
      username: 'ana_01',
      role: 'user',
      email_verified_at: expect.any(Function),
    });
    // Las cuentas del comando admin nacen verificadas.
    expect(repo.insert.mock.calls[0][0].email_verified_at()).toBe('now()');
    expect(user).toEqual({
      id: 'uuid-1',
      email: 'ana@example.com',
      role: 'user',
      is_active: true,
      token_version: 1,
    });
  });

  it('rechaza un email con formato inválido sin escribir', async () => {
    const { service, repo } = buildService();

    await expect(
      service.create({ email: 'sin-arroba', password: PASSWORD }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it('lanza ConflictException con un email duplicado, sin consultar antes', async () => {
    const { service, repo } = buildService();
    repo.insert.mockRejectedValue(databaseError('23505'));

    const error = await captureError(
      service.create({
        email: 'ana@example.com',
        password: PASSWORD,
        username: 'ana_01',
      }),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe('Ya existe un usuario con ese email');
    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('no expone el hash si la base falla', async () => {
    const { service, repo } = buildService();
    repo.insert.mockRejectedValue(databaseError('42P01'));

    const error = await captureError(
      service.create({
        email: 'ana@example.com',
        password: PASSWORD,
        username: 'ana_01',
      }),
    );

    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
    expect(error).toMatchObject({ code: '42P01' });
  });

  it('un admin se puede crear sin nombre de usuario (R39)', async () => {
    const { service, repo } = buildService();

    await service.create({
      email: 'jefa@example.com',
      password: PASSWORD,
      role: 'admin',
    });

    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ username: null, role: 'admin' }),
    );
  });

  it('una cuenta de rol user exige nombre de usuario válido, sin escribir', async () => {
    const { service, repo, passwords } = buildService();

    const sinNombre = await captureError(
      service.create({ email: 'ana@example.com', password: PASSWORD }),
    );
    const reservado = await captureError(
      service.create({
        email: 'ana@example.com',
        password: PASSWORD,
        username: 'admin',
      }),
    );

    expect(sinNombre).toBeInstanceOf(BadRequestException);
    expect(sinNombre.message).toBe(
      'Una cuenta de rol user necesita un nombre de usuario',
    );
    expect(reservado.message).toBe('Ese nombre de usuario está reservado');
    expect(repo.insert).not.toHaveBeenCalled();
    expect(passwords.hash).not.toHaveBeenCalled();
  });
});

describe('UsersService: búsquedas', () => {
  it('findByEmail normaliza y no pide el hash', async () => {
    const { service, repo } = buildService();

    await expect(service.findByEmail(' Ana@Example.com ')).resolves.toBeNull();

    const [options] = repo.findOne.mock.calls[0];
    expect(options.where).toEqual({ email: 'ana@example.com' });
    expect(options.select?.password_hash).toBeUndefined();
  });

  it('findByEmailWithPassword normaliza y pide el hash', async () => {
    const { service, repo } = buildService();

    await expect(
      service.findByEmailWithPassword(' Ana@Example.com '),
    ).resolves.toBeNull();

    const [options] = repo.findOne.mock.calls[0];
    expect(options.where).toEqual({ email: 'ana@example.com' });
    expect(options.select).toMatchObject({ id: true, password_hash: true });
  });

  it('findSessionState selecciona solo las columnas de sesión', async () => {
    const { service, repo } = buildService();

    await service.findSessionState('uuid-1');

    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'uuid-1' },
      select: {
        id: true,
        email: true,
        username: true,
        email_verified_at: true,
        deletion_scheduled_at: true,
        role: true,
        is_active: true,
        token_version: true,
      },
    });
  });

  it('findByEmailWithPassword incluye nombre de usuario y verificación', async () => {
    const { service, repo } = buildService();

    await service.findByEmailWithPassword('ana@example.com');

    const [options] = repo.findOne.mock.calls[0];
    expect(options.select).toMatchObject({
      username: true,
      email_verified_at: true,
      deletion_scheduled_at: true,
    });
  });

  it('findIdByUsername busca por el nombre y devuelve solo el id', async () => {
    const { service, repo } = buildService();
    repo.findOne.mockResolvedValue({ id: 'uuid-1' });

    await expect(service.findIdByUsername('ana_01')).resolves.toEqual({
      id: 'uuid-1',
    });
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { username: 'ana_01' },
      select: { id: true },
    });
  });
});

describe('UsersService: cuentas pendientes (US-24)', () => {
  it('crearPendiente inserta sin verificar, con rol user, y devuelve el id', async () => {
    const { service, repo } = buildService();

    await expect(
      service.crearPendiente({
        email: ' Ana@Example.com ',
        password_hash: HASH,
        username: 'ana_01',
      }),
    ).resolves.toBe('uuid-1');

    expect(repo.insert).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password_hash: HASH,
      username: 'ana_01',
      role: 'user',
    });
  });

  it.each([
    ['un email inválido', { email: 'sin-arroba', username: 'ana_01' }],
    ['un nombre inválido', { email: 'ana@example.com', username: 'Ana 01' }],
    ['un nombre reservado', { email: 'ana@example.com', username: 'admin' }],
  ])('crearPendiente rechaza %s sin escribir', async (_caso, datos) => {
    const { service, repo } = buildService();

    await expect(
      service.crearPendiente({ ...datos, password_hash: HASH }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it.each([
    ['users_username_unique', 'Ese nombre de usuario ya está en uso'],
    ['users_email_unique', 'Ya existe un usuario con ese email'],
  ])('distingue la restricción %s', async (constraint, mensaje) => {
    const { service, repo } = buildService();
    repo.insert.mockRejectedValue(databaseError('23505', constraint));

    const error = await captureError(
      service.crearPendiente({
        email: 'ana@example.com',
        password_hash: HASH,
        username: 'ana_01',
      }),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe(mensaje);
    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
  });

  it('actualizarPendiente cambia hash y nombre solo si la cuenta sigue sin verificar', async () => {
    const { service, repo } = buildService();

    await expect(
      service.actualizarPendiente('uuid-1', HASH, 'ana_02'),
    ).resolves.toBe(true);
    expect(repo.update).toHaveBeenCalledWith(
      { id: 'uuid-1', email_verified_at: IsNull() },
      { password_hash: HASH, username: 'ana_02' },
    );

    repo.update.mockResolvedValue({ affected: 0 });
    await expect(
      service.actualizarPendiente('uuid-1', HASH, 'ana_02'),
    ).resolves.toBe(false);
  });

  it('actualizarPendiente con un nombre tomado responde 409', async () => {
    const { service, repo } = buildService();
    repo.update.mockRejectedValue(
      databaseError('23505', 'users_username_unique'),
    );

    await expect(
      service.actualizarPendiente('uuid-1', HASH, 'ana_02'),
    ).rejects.toThrow('Ese nombre de usuario ya está en uso');
  });

  it('marcarVerificado con un nombre tomado responde 409', async () => {
    const { service, repo } = buildService();
    repo.update.mockRejectedValue(
      databaseError('23505', 'users_username_unique'),
    );

    await expect(
      service.marcarVerificado('uuid-1', HASH, 'ana_02'),
    ).rejects.toThrow('Ese nombre de usuario ya está en uso');
  });

  it('marcarVerificado guarda la hora de la base solo una vez y solo con la contraseña comprobada', async () => {
    const { service, repo } = buildService();

    await expect(
      service.marcarVerificado('uuid-1', HASH, 'ana_01'),
    ).resolves.toBe(true);
    const [criteria, values] = repo.update.mock.calls[0];
    expect(criteria).toEqual({
      id: 'uuid-1',
      email_verified_at: IsNull(),
      password_hash: HASH,
    });
    expect(values).toEqual({
      username: 'ana_01',
      email_verified_at: expect.any(Function),
    });
    expect(values.email_verified_at()).toBe('now()');

    repo.update.mockResolvedValue({ affected: 0 });
    await expect(
      service.marcarVerificado('uuid-1', HASH, 'ana_01'),
    ).resolves.toBe(false);
  });
});

describe('UsersService: cambios', () => {
  it('recordLogin guarda last_login_at con la hora de la base', async () => {
    const { service, repo } = buildService();

    await service.recordLogin('uuid-1');

    expect(singleUpdate(repo)).toEqual({
      criteria: { id: 'uuid-1' },
      values: { last_login_at: 'SQL now()' },
    });
  });

  it('changePassword actualiza hash, fecha y versión en un solo UPDATE', async () => {
    const { service, repo } = buildService();

    await service.changePassword('uuid-1', PASSWORD);

    expect(singleUpdate(repo)).toEqual({
      criteria: { id: 'uuid-1' },
      values: {
        password_hash: HASH,
        password_changed_at: 'SQL now()',
        token_version: 'SQL token_version + 1',
      },
    });
  });

  it('changePassword no expone el hash si la base falla', async () => {
    const { service, repo } = buildService();
    repo.update.mockRejectedValue(databaseError('57014'));

    const error = await captureError(
      service.changePassword('uuid-1', PASSWORD),
    );

    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
    expect(error).toMatchObject({ code: '57014' });
  });

  it('changeRole cambia el rol e incrementa la versión en un solo UPDATE', async () => {
    const { service, repo } = buildService();

    await service.changeRole('uuid-1', 'admin');

    expect(singleUpdate(repo).values).toEqual({
      role: 'admin',
      token_version: 'SQL token_version + 1',
    });
  });

  it('deactivate desactiva e incrementa la versión en un solo UPDATE', async () => {
    const { service, repo } = buildService();

    await service.deactivate('uuid-1');

    expect(singleUpdate(repo).values).toEqual({
      is_active: false,
      token_version: 'SQL token_version + 1',
    });
  });

  it('activate reactiva sin tocar la versión', async () => {
    const { service, repo } = buildService();

    await service.activate('uuid-1');

    expect(singleUpdate(repo).values).toEqual({ is_active: true });
  });

  it('lanza NotFoundException si el UPDATE no afecta filas', async () => {
    const { service, repo } = buildService();
    repo.update.mockResolvedValue({ affected: 0 });

    for (const call of [
      () => service.recordLogin('uuid-x'),
      () => service.changePassword('uuid-x', PASSWORD),
      () => service.changeRole('uuid-x', 'admin'),
      () => service.deactivate('uuid-x'),
      () => service.activate('uuid-x'),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundException);
    }
  });
});

describe('UsersService: métodos de acceso externos (US-24)', () => {
  /** Manager de TypeORM con una transacción que comparte sus inserts. */
  function conManager() {
    const built = buildService();
    const manager = {
      findOne: vi.fn().mockResolvedValue(null),
      insert: vi
        .fn()
        .mockResolvedValueOnce({ generatedMaps: [{ id: 'uuid-9' }] })
        .mockResolvedValue({ generatedMaps: [{ id: 'identidad-1' }] }),
      delete: vi.fn().mockResolvedValue({ affected: 0 }),
      transaction: vi.fn(),
    };
    manager.transaction.mockImplementation(
      (trabajo: (m: typeof manager) => Promise<unknown>) => trabajo(manager),
    );
    Object.assign(built.repo, { manager });
    return { ...built, manager };
  }

  it('findIdentidad busca por proveedor e id del proveedor, nunca por email', async () => {
    const { service, manager } = conManager();
    manager.findOne.mockResolvedValue({ user_id: 'uuid-1' });

    await expect(service.findIdentidad('google', 'sub-1')).resolves.toEqual({
      user_id: 'uuid-1',
    });
    expect(manager.findOne).toHaveBeenCalledWith(UserIdentity, {
      where: { provider: 'google', provider_user_id: 'sub-1' },
      select: { user_id: true },
    });
  });

  it('crearConIdentidad inserta usuario verificado sin contraseña y su método en una transacción', async () => {
    const { service, manager, repo } = conManager();

    await expect(
      service.crearConIdentidad({
        email: ' Ana@Example.com ',
        username: 'ana_01',
        provider: 'discord',
        provider_user_id: '123',
      }),
    ).resolves.toBe('uuid-9');

    expect(manager.transaction).toHaveBeenCalledTimes(1);
    expect(repo.insert).not.toHaveBeenCalled();
    const [[entidadUsuario, usuario], [entidadIdentidad, identidad]] =
      manager.insert.mock.calls;
    expect(entidadUsuario).toBe(User);
    expect(usuario).toEqual({
      email: 'ana@example.com',
      username: 'ana_01',
      password_hash: null,
      role: 'user',
      email_verified_at: expect.any(Function),
    });
    expect(usuario.email_verified_at()).toBe('now()');
    expect(entidadIdentidad).toBe(UserIdentity);
    expect(identidad).toEqual({
      user_id: 'uuid-9',
      provider: 'discord',
      provider_user_id: '123',
      email: 'ana@example.com',
    });
  });

  it('crearConIdentidad borra en la misma transacción la cuenta pendiente con ese email antes de crear la nueva (W3)', async () => {
    const { service, manager, repo } = conManager();
    Object.assign(repo, { delete: vi.fn() });

    await service.crearConIdentidad({
      email: ' Ana@Example.com ',
      username: 'ana_01',
      provider: 'google',
      provider_user_id: '1',
    });

    // Solo una cuenta `user` sin verificar: una verificada da 409 por el email.
    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(User, {
      email: 'ana@example.com',
      email_verified_at: IsNull(),
      role: 'user',
    });
    expect(manager.delete.mock.invocationCallOrder[0]).toBeLessThan(
      manager.insert.mock.invocationCallOrder[0],
    );
    expect(
      (repo as unknown as { delete: ReturnType<typeof vi.fn> }).delete,
    ).not.toHaveBeenCalled();
  });

  it('crearConIdentidad no deja borrada la cuenta pendiente si el alta falla (W3)', async () => {
    const { service, manager } = conManager();
    manager.insert.mockReset();
    manager.insert.mockRejectedValue(
      databaseError('23505', 'users_email_unique'),
    );

    const error = await captureError(
      service.crearConIdentidad({
        email: 'ana@example.com',
        username: 'ana_01',
        provider: 'google',
        provider_user_id: '1',
      }),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe('Ya existe un usuario con ese email');
    // El borrado y el alta fallida van en la misma transacción: se revierten juntos.
    expect(manager.transaction).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['un email inválido', { email: 'sin-arroba', username: 'ana_01' }],
    ['un nombre reservado', { email: 'ana@example.com', username: 'admin' }],
  ])('crearConIdentidad rechaza %s sin escribir', async (_caso, datos) => {
    const { service, manager } = conManager();

    await expect(
      service.crearConIdentidad({
        ...datos,
        provider: 'google',
        provider_user_id: '1',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(manager.transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['users_username_unique', 'Ese nombre de usuario ya está en uso'],
    ['users_email_unique', 'Ya existe un usuario con ese email'],
    [
      'user_identities_provider_user_unique',
      'Ese método ya está vinculado a otra cuenta.',
    ],
  ])(
    'crearConIdentidad distingue la restricción %s',
    async (constraint, mensaje) => {
      const { service, manager } = conManager();
      manager.transaction.mockRejectedValue(databaseError('23505', constraint));

      const error = await captureError(
        service.crearConIdentidad({
          email: 'ana@example.com',
          username: 'ana_01',
          provider: 'google',
          provider_user_id: '1',
        }),
      );

      expect(error).toBeInstanceOf(ConflictException);
      expect(error.message).toBe(mensaje);
    },
  );

  it('vincularIdentidad inserta el método con el email normalizado', async () => {
    const { service, manager } = conManager();

    await service.vincularIdentidad({
      user_id: 'uuid-1',
      provider: 'google',
      provider_user_id: 'sub-1',
      email: 'Ana@Example.com',
    });

    expect(manager.insert).toHaveBeenCalledWith(UserIdentity, {
      user_id: 'uuid-1',
      provider: 'google',
      provider_user_id: 'sub-1',
      email: 'ana@example.com',
    });
  });

  it.each([
    [
      'user_identities_provider_user_unique',
      'Ese método ya está vinculado a otra cuenta.',
    ],
    [
      'user_identities_user_provider_unique',
      'La cuenta ya tiene vinculado ese proveedor.',
    ],
  ])(
    'vincularIdentidad distingue la restricción %s',
    async (constraint, mensaje) => {
      const { service, manager } = conManager();
      manager.insert.mockReset();
      manager.insert.mockRejectedValue(databaseError('23505', constraint));

      const error = await captureError(
        service.vincularIdentidad({
          user_id: 'uuid-1',
          provider: 'google',
          provider_user_id: 'sub-1',
          email: 'ana@example.com',
        }),
      );

      expect(error).toBeInstanceOf(ConflictException);
      expect(error.message).toBe(mensaje);
    },
  );
});

describe('UsersService: cuenta del jugador (T6)', () => {
  /** Manager con una transacción que comparte sus consultas. */
  function conTransaccion() {
    const built = buildService();
    const manager = {
      findOne: vi.fn(),
      find: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({ affected: 1 }),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      transaction: vi.fn(),
    };
    manager.transaction.mockImplementation(
      (trabajo: (m: typeof manager) => Promise<unknown>) => trabajo(manager),
    );
    Object.assign(built.repo, {
      manager,
      delete: vi.fn().mockResolvedValue({ affected: 2 }),
    });
    return { ...built, manager };
  }

  it('findCuenta lee la fila con el hash y los proveedores vinculados', async () => {
    const { service, repo, manager } = conTransaccion();
    repo.findOne.mockResolvedValue({ id: 'uuid-1', password_hash: HASH });
    manager.find.mockResolvedValue([
      { provider: 'google' },
      { provider: 'discord' },
    ]);

    await expect(service.findCuenta('uuid-1')).resolves.toEqual({
      id: 'uuid-1',
      password_hash: HASH,
      metodos: ['discord', 'google'],
    });
    const [opciones] = repo.findOne.mock.calls[0];
    expect(opciones.where).toEqual({ id: 'uuid-1' });
    expect(opciones.select).toMatchObject({
      password_hash: true,
      username_changed_at: true,
      deletion_scheduled_at: true,
    });
    expect(manager.find).toHaveBeenCalledWith(UserIdentity, {
      where: { user_id: 'uuid-1' },
      select: { provider: true },
    });
  });

  it('findCuenta devuelve null sin buscar métodos si la cuenta no existe', async () => {
    const { service, manager } = conTransaccion();

    await expect(service.findCuenta('uuid-x')).resolves.toBeNull();
    expect(manager.find).not.toHaveBeenCalled();
  });

  it('cambiarUsername actualiza nombre y fecha solo si pasaron los 30 días, en un UPDATE', async () => {
    const { service, repo } = buildService();
    const limite = new Date('2026-12-01T00:00:00Z');

    await expect(
      service.cambiarUsername('uuid-1', 'ana_nueva', limite),
    ).resolves.toBe(true);

    expect(repo.update).toHaveBeenCalledWith(
      {
        id: 'uuid-1',
        username_changed_at: Or(IsNull(), LessThanOrEqual(limite)),
      },
      { username: 'ana_nueva', username_changed_at: expect.any(Function) },
    );
    expect(repo.update.mock.calls[0][1].username_changed_at()).toBe('now()');
  });

  it('cambiarUsername devuelve false si el UPDATE no afecta filas, y valida el nombre', async () => {
    const { service, repo } = buildService();
    repo.update.mockResolvedValue({ affected: 0 });

    await expect(
      service.cambiarUsername('uuid-1', 'ana_nueva', new Date()),
    ).resolves.toBe(false);
    await expect(
      service.cambiarUsername('uuid-1', 'admin', new Date()),
    ).rejects.toThrow(BadRequestException);
  });

  it('cambiarUsername con un nombre tomado responde 409', async () => {
    const { service, repo } = buildService();
    repo.update.mockRejectedValue(
      databaseError('23505', 'users_username_unique'),
    );

    const error = await captureError(
      service.cambiarUsername('uuid-1', 'tomado', new Date()),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe('Ese nombre de usuario ya está en uso');
  });

  it('asignarUsername (comando admin) valida el nombre y no toca la fecha de cambio', async () => {
    const { service, repo } = buildService();

    await service.asignarUsername('uuid-1', 'jefa');

    expect(singleUpdate(repo)).toEqual({
      criteria: { id: 'uuid-1' },
      values: { username: 'jefa' },
    });
    await expect(service.asignarUsername('uuid-1', 'ab')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('programarBorrado marca la fecha e incrementa la versión solo en cuentas user sin borrado, y devuelve la fecha', async () => {
    const { service, repo } = buildService();
    const fecha = new Date('2027-01-10T12:00:00Z');
    repo.findOne.mockResolvedValue({ deletion_scheduled_at: fecha });

    await expect(service.programarBorrado('uuid-1')).resolves.toBe(fecha);

    const [criterio, valores] = repo.update.mock.calls[0];
    expect(criterio).toEqual({
      id: 'uuid-1',
      role: 'user',
      deletion_scheduled_at: IsNull(),
    });
    expect(valores.deletion_scheduled_at()).toBe('now()');
    expect(valores.token_version()).toBe('token_version + 1');
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 'uuid-1' },
      select: { id: true, deletion_scheduled_at: true },
    });
  });

  it('programarBorrado devuelve null sin leer si el UPDATE no afecta filas', async () => {
    const { service, repo } = buildService();
    repo.update.mockResolvedValue({ affected: 0 });

    await expect(service.programarBorrado('uuid-1')).resolves.toBeNull();
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('cancelarBorrado limpia la fecha solo si había un borrado programado', async () => {
    const { service, repo } = buildService();

    await expect(service.cancelarBorrado('uuid-1')).resolves.toBe(true);
    expect(repo.update).toHaveBeenCalledWith(
      { id: 'uuid-1', deletion_scheduled_at: Not(IsNull()) },
      { deletion_scheduled_at: null },
    );
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(service.cancelarBorrado('uuid-1')).resolves.toBe(false);
  });

  it('borrarVencidas borra solo cuentas user con el borrado de hace más de 14 días (R32)', async () => {
    const { service, repo } = conTransaccion();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-24T03:00:00Z'));
    try {
      await expect(service.borrarVencidas(14)).resolves.toBe(2);
    } finally {
      vi.useRealTimers();
    }

    expect(
      (repo as unknown as { delete: ReturnType<typeof vi.fn> }).delete,
    ).toHaveBeenCalledWith({
      role: 'user',
      deletion_scheduled_at: LessThan(new Date('2027-01-10T03:00:00Z')),
    });
  });

  describe('quitarMetodo (R27, R37)', () => {
    function cuenta(
      manager: ReturnType<typeof conTransaccion>['manager'],
      fila: { role: string; password_hash: string | null } | null,
      proveedores: string[],
    ) {
      manager.findOne.mockResolvedValue(fila && { id: 'uuid-1', ...fila });
      manager.find.mockResolvedValue(
        proveedores.map((provider) => ({ provider })),
      );
    }

    it('bloquea la fila del usuario dentro de la transacción antes de decidir', async () => {
      const { service, manager } = conTransaccion();
      cuenta(manager, { role: 'user', password_hash: HASH }, ['google']);

      await expect(service.quitarMetodo('uuid-1', 'google')).resolves.toBe(
        'quitado',
      );

      expect(manager.transaction).toHaveBeenCalledTimes(1);
      expect(manager.findOne).toHaveBeenCalledWith(User, {
        where: { id: 'uuid-1' },
        select: { id: true, role: true, password_hash: true },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.delete).toHaveBeenCalledWith(UserIdentity, {
        user_id: 'uuid-1',
        provider: 'google',
      });
    });

    it('quita la contraseña si queda un proveedor', async () => {
      const { service, manager } = conTransaccion();
      cuenta(manager, { role: 'user', password_hash: HASH }, ['discord']);

      await expect(service.quitarMetodo('uuid-1', 'password')).resolves.toBe(
        'quitado',
      );
      expect(manager.update).toHaveBeenCalledWith(
        User,
        { id: 'uuid-1' },
        { password_hash: null },
      );
    });

    it.each([
      [
        'el único proveedor',
        { role: 'user', password_hash: null },
        ['google'],
        'google',
        'ultimo',
      ],
      [
        'la única contraseña',
        { role: 'user', password_hash: HASH },
        [],
        'password',
        'ultimo',
      ],
      [
        'un proveedor no vinculado',
        { role: 'user', password_hash: HASH },
        ['google'],
        'discord',
        'inexistente',
      ],
      [
        'una contraseña que no hay',
        { role: 'user', password_hash: null },
        ['google', 'discord'],
        'password',
        'inexistente',
      ],
      [
        'la contraseña de un admin',
        { role: 'admin', password_hash: HASH },
        ['google'],
        'password',
        'admin',
      ],
    ] as const)(
      '%s no se quita',
      async (_caso, fila, proveedores, metodo, resultado) => {
        const { service, manager } = conTransaccion();
        cuenta(manager, fila, [...proveedores]);

        await expect(service.quitarMetodo('uuid-1', metodo)).resolves.toBe(
          resultado,
        );
        expect(manager.update).not.toHaveBeenCalled();
        expect(manager.delete).not.toHaveBeenCalled();
      },
    );

    it('una cuenta que ya no existe da inexistente', async () => {
      const { service, manager } = conTransaccion();
      cuenta(manager, null, []);

      await expect(service.quitarMetodo('uuid-1', 'google')).resolves.toBe(
        'inexistente',
      );
      expect(manager.delete).not.toHaveBeenCalled();
    });
  });
});
