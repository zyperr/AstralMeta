import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isEmail } from 'class-validator';
import { Repository } from 'typeorm';
import { PasswordService } from './password.service.js';
import type { UserRole } from './user.constants.js';
import { User } from './user.entity.js';
import { errorCode } from './utils/error-code.js';
import { normalizeEmail } from './utils/normalize-email.js';

/** Datos de un usuario que se pueden entregar fuera del servicio y que definen su sesión. */
export type UserSummary = Pick<
  User,
  'id' | 'email' | 'role' | 'is_active' | 'token_version'
>;

export type CreateUserInput = {
  email: string;
  password: string;
  role?: UserRole;
};

/**
 * Fallo de la base al escribir un usuario. No conserva el error original porque
 * sus parámetros y su detalle pueden incluir el hash de la contraseña.
 */
export class UserStorageError extends Error {
  constructor(readonly code?: string) {
    super('No se pudo guardar el usuario en la base de datos');
    this.name = 'UserStorageError';
  }
}

const UNIQUE_VIOLATION = '23505';
const INCREMENT_TOKEN_VERSION = () => 'token_version + 1';
const NOW = () => 'now()';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly passwords: PasswordService,
  ) {}

  async create({
    email,
    password,
    role = 'user',
  }: CreateUserInput): Promise<UserSummary> {
    const normalized = normalizeEmail(email);
    if (!isEmail(normalized)) {
      throw new BadRequestException('El email no tiene un formato válido');
    }
    const password_hash = await this.passwords.hash(password);

    // Sin consulta previa: la restricción única resuelve las altas simultáneas.
    const { generatedMaps } = await this.write(() =>
      this.userRepo.insert({ email: normalized, password_hash, role }),
    );
    const { id, is_active, token_version } = generatedMaps[0] as UserSummary;
    return { id, email: normalized, role, is_active, token_version };
  }

  findByEmail(email: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { email: normalizeEmail(email) } });
  }

  /** Solo para comprobar credenciales: el resultado incluye el hash. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepo.findOne({
      where: { email: normalizeEmail(email) },
      select: {
        id: true,
        email: true,
        password_hash: true,
        role: true,
        is_active: true,
        token_version: true,
        password_changed_at: true,
        last_login_at: true,
        created_at: true,
        updated_at: true,
      },
    });
  }

  findSessionState(id: string): Promise<UserSummary | null> {
    return this.userRepo.findOne({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        is_active: true,
        token_version: true,
      },
    });
  }

  recordLogin(id: string): Promise<void> {
    return this.update(id, { last_login_at: NOW });
  }

  async changePassword(id: string, password: string): Promise<void> {
    const password_hash = await this.passwords.hash(password);
    await this.update(id, {
      password_hash,
      password_changed_at: NOW,
      token_version: INCREMENT_TOKEN_VERSION,
    });
  }

  changeRole(id: string, role: UserRole): Promise<void> {
    return this.update(id, { role, token_version: INCREMENT_TOKEN_VERSION });
  }

  deactivate(id: string): Promise<void> {
    return this.update(id, {
      is_active: false,
      token_version: INCREMENT_TOKEN_VERSION,
    });
  }

  /** No toca token_version: los tokens anteriores a la desactivación siguen anulados. */
  activate(id: string): Promise<void> {
    return this.update(id, { is_active: true });
  }

  /** Un solo UPDATE: la versión se incrementa en la base, sin leerla antes. */
  private async update(
    id: string,
    changes: Parameters<Repository<User>['update']>[1],
  ): Promise<void> {
    const { affected } = await this.write(() =>
      this.userRepo.update({ id }, changes),
    );
    if (affected === 0) {
      throw new NotFoundException(
        `No se encontró ningún usuario con el ID ${id}`,
      );
    }
  }

  private async write<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const code = errorCode(error);
      if (code === UNIQUE_VIOLATION) {
        throw new ConflictException('Ya existe un usuario con ese email');
      }
      throw new UserStorageError(code);
    }
  }
}
