import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { PasswordService } from '../users/password.service.js';
import type { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { borradoProgramadoPara } from '../users/utils/borrado.js';
import {
  CODIGO_EMAIL_NO_VERIFICADO,
  CREDENCIALES_INCORRECTAS,
  DURACION_RECORDAR_SEGUNDOS,
  DURACION_SESION_SEGUNDOS,
  EMAIL_NO_VERIFICADO,
  SESION_INVALIDA,
} from './auth.constants.js';
import type { Sesion, UsuarioAutenticado } from './auth.types.js';
import { consultarDependencia } from './dependencia.js';
import { SessionTokenService } from './session-token.service.js';

/**
 * Hash bcrypt de un valor aleatorio descartado. Se compara cuando el email no
 * existe, para que la respuesta tarde lo mismo que con una cuenta real.
 */
const HASH_FICTICIO =
  '$2b$12$rLX634OQqqcmKVGM9QZYLe3tZt4y4jEao5eknI156Pth/sf/mTqNy';

const claveAnulado = (jti: string) => `auth:deny:${jti}`;

/** Lo que hace falta de una cuenta para abrirle una sesión. */
export type CuentaParaSesion = Pick<
  User,
  'id' | 'email' | 'role' | 'username' | 'token_version'
> &
  Partial<Pick<User, 'deletion_scheduled_at'>>;

/** Lo que ve la web de la cuenta con sesión (login, `/auth/me`). */
function comoUsuario(cuenta: CuentaParaSesion): UsuarioAutenticado {
  const { id, email, role, username, deletion_scheduled_at } = cuenta;
  return {
    id,
    email,
    role,
    username,
    borradoProgramadoPara: borradoProgramadoPara(deletion_scheduled_at),
  };
}

export type SesionAbierta = {
  token: string;
  usuario: UsuarioAutenticado;
  /** Duración del token; la cookie usa la misma. */
  duracionSegundos: number;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: SessionTokenService,
    private readonly redis: RedisService,
  ) {}

  /** 503 si falta configurar el secreto de sesión. */
  comprobarConfiguracion(): void {
    this.tokens.comprobarConfiguracion();
  }

  async iniciarSesion(
    email: string,
    password: string,
    recordar = false,
  ): Promise<SesionAbierta> {
    this.tokens.comprobarConfiguracion();

    const usuario = await consultarDependencia(() =>
      this.users.findByEmailWithPassword(email),
    );
    // La comparación va antes de decidir: su tiempo no puede depender de la cuenta.
    const coincide = await this.passwords.verify(
      password,
      usuario?.password_hash ?? HASH_FICTICIO,
    );
    if (!usuario || !coincide || !usuario.is_active) {
      throw new UnauthorizedException(CREDENCIALES_INCORRECTAS);
    }
    // Solo con la contraseña correcta: si no, revelaría que la cuenta existe (R5).
    if (!usuario.email_verified_at) {
      throw new ForbiddenException({
        message: EMAIL_NO_VERIFICADO,
        codigo: CODIGO_EMAIL_NO_VERIFICADO,
      });
    }

    // La versión leída antes de comparar: si la clave cambió mientras tanto,
    // este token nace anulado.
    return this.abrirSesion(usuario, recordar);
  }

  /**
   * Registra el ingreso y firma el token. Quien llama ya comprobó la identidad.
   * "Recordarme" da 30 días, salvo a un admin: siempre 8 h (R20, R38).
   */
  async abrirSesion(
    cuenta: CuentaParaSesion,
    recordar = false,
  ): Promise<SesionAbierta> {
    if (!(await this.registrarIngreso(cuenta.id))) {
      throw new UnauthorizedException(CREDENCIALES_INCORRECTAS);
    }
    const duracionSegundos =
      recordar && cuenta.role !== 'admin'
        ? DURACION_RECORDAR_SEGUNDOS
        : DURACION_SESION_SEGUNDOS;
    const token = await this.tokens.firmar(
      cuenta.id,
      cuenta.token_version,
      duracionSegundos,
    );
    return { token, usuario: comoUsuario(cuenta), duracionSegundos };
  }

  /**
   * Firma un token nuevo para la sesión actual con la versión vigente de la
   * cuenta y el mismo vencimiento (R28): tras incrementar `token_version`, esta
   * sesión sigue y las demás quedan cerradas.
   */
  async reemitirSesion(
    id: string,
    { exp }: Sesion,
  ): Promise<Omit<SesionAbierta, 'usuario'>> {
    const estado = await consultarDependencia(() =>
      this.users.findSessionState(id),
    );
    if (!estado || !estado.is_active) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    const duracionSegundos = Math.max(1, exp - Math.floor(Date.now() / 1000));
    const token = await this.tokens.firmar(
      id,
      estado.token_version,
      duracionSegundos,
    );
    return { token, duracionSegundos };
  }

  async validarSesion(
    token: string,
  ): Promise<{ usuario: UsuarioAutenticado; sesion: Sesion }> {
    const { usuario, sesion } = await this.comprobarSesion(token);
    return { usuario, sesion };
  }

  /**
   * Como `validarSesion`, y devuelve también la `token_version` con la que se
   * firmó: el vínculo de OAuth la guarda para atarse a esta sesión (A-002).
   */
  validarSesionConVersion(token: string) {
    return this.comprobarSesion(token);
  }

  /** `true` si el token con ese `jti` se anuló al cerrar la sesión. */
  estaRevocada(jti: string): Promise<boolean> {
    return consultarDependencia(() => this.redis.existe(claveAnulado(jti)));
  }

  private async comprobarSesion(token: string): Promise<{
    usuario: UsuarioAutenticado;
    sesion: Sesion;
    version: number;
  }> {
    const { sub, ver, jti, exp } = await this.tokens.verificar(token);

    if (await this.estaRevocada(jti)) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    const estado = await consultarDependencia(() =>
      this.users.findSessionState(sub),
    );
    if (!estado || !estado.is_active || estado.token_version !== ver) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    return {
      usuario: comoUsuario(estado),
      sesion: { jti, exp },
      version: ver,
    };
  }

  /** Anula solo este token, hasta el momento en que habría vencido. */
  async cerrarSesion({ jti, exp }: Sesion): Promise<void> {
    const restante = Math.max(1, exp - Math.floor(Date.now() / 1000));
    await consultarDependencia(() =>
      this.redis.guardarConVencimiento(claveAnulado(jti), '1', restante),
    );
  }

  /** `false` si el usuario se borró mientras iniciaba sesión. */
  private registrarIngreso(id: string): Promise<boolean> {
    return consultarDependencia(async () => {
      try {
        await this.users.recordLogin(id);
        return true;
      } catch (error) {
        if (error instanceof NotFoundException) return false;
        throw error;
      }
    });
  }
}
