import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isEmail } from 'class-validator';
import {
  IsNull,
  LessThan,
  LessThanOrEqual,
  Not,
  Or,
  Repository,
} from 'typeorm';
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
  Pick<User, 'username' | 'email_verified_at' | 'deletion_scheduled_at'>;

/** La cuenta con su hash y sus métodos externos (T6). Solo para el servicio de la cuenta. */
export type CuentaCompleta = UserSummary &
  Pick<
    User,
    | 'username'
    | 'password_hash'
    | 'username_changed_at'
    | 'deletion_scheduled_at'
  > & { metodos: OAuthProvider[] };

/** Resultado de quitar un método de acceso (R27, R37). */
export type ResultadoQuitarMetodo =
  'quitado' | 'inexistente' | 'ultimo' | 'admin';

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
  /** Ya normalizado. Obligatorio con el rol user; un admin puede no tenerlo (R39). */
  username?: string;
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
    username,
  }: CreateUserInput): Promise<UserSummary> {
    const normalized = normalizeEmail(email);
    if (!isEmail(normalized)) {
      throw new BadRequestException('El email no tiene un formato válido');
    }
    if (username === undefined && role === 'user') {
      throw new BadRequestException(
        'Una cuenta de rol user necesita un nombre de usuario',
      );
    }
    const motivo =
      username === undefined ? null : motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);
    const password_hash = await this.passwords.hash(password);

    // Sin consulta previa: la restricción única resuelve las altas simultáneas.
    // Las cuentas creadas por el comando admin nacen verificadas.
    const { generatedMaps } = await this.write(() =>
      this.userRepo.insert({
        email: normalized,
        password_hash,
        username: username ?? null,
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
   * no se verifica. En el mismo UPDATE guarda el nombre elegido (ya
   * normalizado): recién acá queda reservado (R6). Si otra cuenta lo tomó
   * antes, la restricción única da 409 y sigue pendiente.
   */
  async marcarVerificado(
    id: string,
    password_hash: string,
    username: string,
  ): Promise<boolean> {
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, email_verified_at: IsNull(), password_hash },
        { username, email_verified_at: NOW },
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
        deletion_scheduled_at: true,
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
        deletion_scheduled_at: true,
        role: true,
        is_active: true,
        token_version: true,
      },
    });
  }

  /** La cuenta para `/account`: incluye el hash y los proveedores vinculados. */
  async findCuenta(id: string): Promise<CuentaCompleta | null> {
    const cuenta = await this.userRepo.findOne({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        password_hash: true,
        username_changed_at: true,
        deletion_scheduled_at: true,
        role: true,
        is_active: true,
        token_version: true,
      },
    });
    if (!cuenta) return null;
    const identidades = await this.userRepo.manager.find(UserIdentity, {
      where: { user_id: id },
      select: { provider: true },
    });
    const metodos = identidades.map(({ provider }) => provider).sort();
    return { ...cuenta, metodos } as CuentaCompleta;
  }

  /**
   * Cambia el nombre y guarda la fecha (R10), solo si el cambio anterior es de
   * `limite` o antes: el UPDATE lo decide, sin leer antes. El nombre ya viene
   * normalizado; se vuelve a validar como defensa. `false` si no correspondía.
   */
  async cambiarUsername(
    id: string,
    username: string,
    limite: Date,
  ): Promise<boolean> {
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, username_changed_at: Or(IsNull(), LessThanOrEqual(limite)) },
        { username, username_changed_at: NOW },
      ),
    );
    return affected === 1;
  }

  /** Comando admin (R39): asigna el nombre sin la regla de los 30 días. */
  async asignarUsername(id: string, username: string): Promise<void> {
    const motivo = motivoUsernameInvalido(username);
    if (motivo) throw new BadRequestException(motivo);
    await this.update(id, { username });
  }

  /**
   * Quita la contraseña o un proveedor salvo que sea el último método (R27);
   * un admin conserva su contraseña (R37). Decide con la fila del usuario
   * bloqueada: dos pedidos en paralelo no pueden dejarla sin métodos.
   */
  quitarMetodo(
    id: string,
    metodo: OAuthProvider | 'password',
  ): Promise<ResultadoQuitarMetodo> {
    return this.write(() =>
      this.userRepo.manager.transaction(async (manager) => {
        const cuenta = await manager.findOne(User, {
          where: { id },
          select: { id: true, role: true, password_hash: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!cuenta) return 'inexistente';
        const identidades = await manager.find(UserIdentity, {
          where: { user_id: id },
          select: { provider: true },
        });
        const tieneClave = cuenta.password_hash !== null;
        const tiene =
          metodo === 'password'
            ? tieneClave
            : identidades.some((i) => i.provider === metodo);
        if (!tiene) return 'inexistente';
        if (metodo === 'password' && cuenta.role === 'admin') return 'admin';
        if (identidades.length + (tieneClave ? 1 : 0) <= 1) return 'ultimo';

        if (metodo === 'password') {
          await manager.update(User, { id }, { password_hash: null });
        } else {
          await manager.delete(UserIdentity, { user_id: id, provider: metodo });
        }
        return 'quitado';
      }),
    );
  }

  /**
   * Programa el borrado de una cuenta `user` (R30) y cierra todas sus sesiones
   * en el mismo UPDATE. Devuelve la fecha que guardó la base, o `null` si es
   * admin, no existe o ya tenía un borrado programado.
   */
  async programarBorrado(id: string): Promise<Date | null> {
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, role: 'user', deletion_scheduled_at: IsNull() },
        {
          deletion_scheduled_at: NOW,
          token_version: INCREMENT_TOKEN_VERSION,
        },
      ),
    );
    if (affected !== 1) return null;
    const fila = await this.userRepo.findOne({
      where: { id },
      select: { id: true, deletion_scheduled_at: true },
    });
    return fila?.deletion_scheduled_at ?? null;
  }

  /** Cancela el borrado durante la gracia (R31). `false` si no había uno. */
  async cancelarBorrado(id: string): Promise<boolean> {
    const { affected } = await this.write(() =>
      this.userRepo.update(
        { id, deletion_scheduled_at: Not(IsNull()) },
        { deletion_scheduled_at: null },
      ),
    );
    return affected === 1;
  }

  /**
   * Borra las cuentas `user` cuyo borrado se pidió hace más de `dias` días
   * (R32). Sus métodos y códigos se borran por las FK en cascada. Devuelve
   * cuántas borró.
   */
  async borrarVencidas(dias: number): Promise<number> {
    const limite = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
    const { affected } = await this.write(() =>
      this.userRepo.delete({
        role: 'user',
        deletion_scheduled_at: LessThan(limite),
      }),
    );
    return affected ?? 0;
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
