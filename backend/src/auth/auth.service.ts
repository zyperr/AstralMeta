import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { PasswordService } from '../users/password.service.js';
import { UsersService } from '../users/users.service.js';
import { CREDENCIALES_INCORRECTAS, SESION_INVALIDA } from './auth.constants.js';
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

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: SessionTokenService,
    private readonly redis: RedisService,
  ) {}

  async iniciarSesion(
    email: string,
    password: string,
  ): Promise<{ token: string; usuario: UsuarioAutenticado }> {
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

    if (!(await this.registrarIngreso(usuario.id))) {
      throw new UnauthorizedException(CREDENCIALES_INCORRECTAS);
    }
    // La versión leída antes de comparar: si la clave cambió mientras tanto,
    // este token nace anulado.
    const token = await this.tokens.firmar(usuario.id, usuario.token_version);
    const { id, role } = usuario;
    return { token, usuario: { id, email: usuario.email, role } };
  }

  async validarSesion(
    token: string,
  ): Promise<{ usuario: UsuarioAutenticado; sesion: Sesion }> {
    const { sub, ver, jti, exp } = await this.tokens.verificar(token);

    if (
      await consultarDependencia(() => this.redis.existe(claveAnulado(jti)))
    ) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    const estado = await consultarDependencia(() =>
      this.users.findSessionState(sub),
    );
    if (!estado || !estado.is_active || estado.token_version !== ver) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    const { id, email, role } = estado;
    return { usuario: { id, email, role }, sesion: { jti, exp } };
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
