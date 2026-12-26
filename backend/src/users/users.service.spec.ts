import { inspect } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';

const HASH = '$2b$12$hashdeprueba';
const PASSWORD = 'contraseña-larga';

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
function databaseError(code: string) {
  const driverError = Object.assign(new Error('fallo de la base'), {
    code,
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
    });

    expect(passwords.hash).toHaveBeenCalledWith(PASSWORD);
    expect(repo.insert).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password_hash: HASH,
      role: 'user',
    });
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
      service.create({ email: 'ana@example.com', password: PASSWORD }),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('no expone el hash si la base falla', async () => {
    const { service, repo } = buildService();
    repo.insert.mockRejectedValue(databaseError('42P01'));

    const error = await captureError(
      service.create({ email: 'ana@example.com', password: PASSWORD }),
    );

    expect(inspect(error, { depth: 10 })).not.toContain(HASH);
    expect(error).toMatchObject({ code: '42P01' });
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
        role: true,
        is_active: true,
        token_version: true,
      },
    });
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
