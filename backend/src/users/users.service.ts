import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isEmail } from 'class-validator';
import { IsNull, Repository } from 'typeorm';
import { PasswordService } from './password.service.js';
import type { OAuthProvider, UserRole } from './user.constants.js';
import { UserIdentity } from './user-identity.entity.js';
import { User } from './user.entity.js';
import { errorCode } from './utils/error-code.js';
import { normalizeEmail } from './utils/normalize-email.js';
import { motivoUsernameInvalido } from './utils/username.js';

/** Datos de un usuario que se pueden entregar fuera del servicio y que definen su sesión. */
export type UserSummary = Pick<
  User,
  'id' | 'email' | 'role' | 'is_active' | 'token_version'
>;

/** Estado que valida cada pedido con sesión. */
export type SessionState = UserSummary &
  Pick<User, 'username' | 'email_verified_at'>;

/** Alta de una cuenta con email sin verificar (US-24). El hash ya viene hecho. */
export type PendingUserInput = {
  email: string;
  password_hash: string;
  username: string;
};

/** Alta de una cuenta con Google o Discord: verificada y sin contraseña (R17). */
export type OAuthUserInput = {
  email: string;
  username: string;
  provider: OAuthProvider;
  provider_user_id: string;
};

/** Método de acceso externo de un usuario (R13). */
export type IdentityInput = {
  user_id: string;
  provider: OAuthProvider;
  provider_user_id: string;
  email: string;
};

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

export const EMAIL_EN_USO = 'Ya existe un usuario con ese email';
export const USERNAME_EN_USO = 'Ese nombre de usuario ya está en uso';
export const IDENTIDAD_EN_OTRA_CUENTA =
  'Ese método ya está vinculado a otra cuenta.';
export const PROVEEDOR_YA_VINCULADO =
  'La cuenta ya tiene vinculado ese proveedor.';

const UNIQUE_VIOLATION = '23505';
/** Mensaje de cada restricción única; el resto es la del email. */
const CONFLICTOS: Record<string, string> = {
  users_username_unique: USERNAME_EN_USO,
  user_identities_provider_user_unique: IDENTIDAD_EN_OTRA_CUENTA,
  user_identities_user_provider_unique: PROVEEDOR_YA_VINCULADO,
};
/** Restricción violada según PostgreSQL (TypeORM la copia del error del driver). */
const restriccion = (error: unknown): unknown =>
  (error as { constraint?: unknown } | null)?.constraint ??
  (error as { driverError?: { constraint?: unknown } } | null)?.driverError
    ?.constraint;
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
    // Las cuentas creadas por el comando admin nacen verificadas.
    const { generatedMaps } = await this.write(() =>
      this.userRepo.insert({
        email: normalized,
        password_hash,
        role,
        email_verified_at: NOW,
      }),
    );
    const { id, is_active, token_version } = generatedMaps[0] as UserSummary;
    return { id, email: normalized, role, is_active, token_version };
  }

  /**
   * Cuenta de rol `user` que todavía no ingresó el código (R1). Devuelve el id.
   * El nombre ya viene normalizado; se vuelve a validar como defensa.
   */
  async crearPendiente({
    email,
    password_hash,
    username,
  }: PendingUserInput): Promise<string> {
    const normalized = normalizeEmail(email);
    if (!isEmail(normalized)) {
      throw new BadRequestException('El email no tiene un formato válido');
    }
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);

    const { generatedMaps } = await this.write(() =>
      this.userRepo.insert({
        email: normalized,
        password_hash,
        username,
        role: 'user',
      }),
    );
    return (generatedMaps[0] as Pick<User, 'id'>).id;
  }

  /**
   * Reemplaza contraseña y nombre de una cuenta pendiente (R7). `false` si la
   * cuenta ya se verificó o no existe: el UPDATE lo decide, sin leer antes.
   */
  async actualizarPendiente(
    id: string,
    password_hash: string,
    username: string,
  ): Promise<boolean> {
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, email_verified_at: IsNull() },
        { password_hash, username },
      ),
    );
    return affected === 1;
  }

  /**
   * `true` solo para quien la verificó: una cuenta se verifica una vez. Exige
   * el hash que se comparó: si otro registro lo reemplazó mientras tanto (R7),
   * no se verifica.
   */
  async marcarVerificado(id: string, password_hash: string): Promise<boolean> {
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, email_verified_at: IsNull(), password_hash },
        { email_verified_at: NOW },
      ),
    );
    return affected === 1;
  }

  /** Dueño de un método externo. Nunca se busca por el email (R13). */
  findIdentidad(
    provider: OAuthProvider,
    provider_user_id: string,
  ): Promise<Pick<UserIdentity, 'user_id'> | null> {
    return this.userRepo.manager.findOne(UserIdentity, {
      where: { provider, provider_user_id },
      select: { user_id: true },
    });
  }

  /**
   * Crea en una transacción la cuenta verificada, sin contraseña, y su método
   * (R17). En la misma transacción borra la cuenta pendiente con ese email (y
   * sus códigos, por cascada): no probó que el email fuera suyo (W3). Si la
   * cuenta quedó verificada mientras tanto, no se borra y el alta da 409 por
   * el email. El nombre ya viene normalizado; se vuelve a validar como
   * defensa. Devuelve el id.
   */
  async crearConIdentidad({
    email,
    username,
    provider,
    provider_user_id,
  }: OAuthUserInput): Promise<string> {
    const normalized = normalizeEmail(email);
    if (!isEmail(normalized)) {
      throw new BadRequestException('El email no tiene un formato válido');
    }
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);

    return this.write(() =>
      this.userRepo.manager.transaction(async (manager) => {
        await manager.delete(User, {
          email: normalized,
          email_verified_at: IsNull(),
          role: 'user',
        });
        const { generatedMaps } = await manager.insert(User, {
          email: normalized,
          username,
          password_hash: null,
          role: 'user',
          email_verified_at: NOW,
        });
        const { id } = generatedMaps[0] as Pick<User, 'id'>;
        await manager.insert(UserIdentity, {
          user_id: id,
          provider,
          provider_user_id,
          email: normalized,
        });
        return id;
      }),
    );
  }

  /** Vincula un método a una cuenta existente (R26). Las únicas deciden los 409. */
  async vincularIdentidad({
    user_id,
    provider,
    provider_user_id,
    email,
  }: IdentityInput): Promise<void> {
    await this.write(() =>
      this.userRepo.manager.insert(UserIdentity, {
        user_id,
        provider,
        provider_user_id,
        email: normalizeEmail(email),
      }),
    );
  }

  /** El nombre ya viene normalizado. */
  findIdByUsername(username: string): Promise<Pick<User, 'id'> | null> {
    return this.userRepo.findOne({
      where: { username },
      select: { id: true },
    });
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
        username: true,
        email_verified_at: true,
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

  findSessionState(id: string): Promise<SessionState | null> {
    return this.userRepo.findOne({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        email_verified_at: true,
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
        // Los nombres son públicos: avisar que uno está tomado no revela emails.
        const nombre = restriccion(error);
        throw new ConflictException(
          typeof nombre === 'string' && Object.hasOwn(CONFLICTOS, nombre)
            ? CONFLICTOS[nombre]
            : EMAIL_EN_USO,
        );
      }
      throw new UserStorageError(code);
    }
  }
}
