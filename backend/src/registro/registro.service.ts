import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { AuthService, type SesionAbierta } from '../auth/auth.service.js';
import { consultarDependencia } from '../auth/dependencia.js';
import { EmailService } from '../email/email.service.js';
import {
  emailCodigoContrasena,
  emailCodigoVerificacion,
  emailContrasenaCambiada,
  emailCuentaExistente,
} from '../email/email.templates.js';
import { PasswordService } from '../users/password.service.js';
import type { User } from '../users/user.entity.js';
import {
  EMAIL_EN_USO,
  USERNAME_EN_USO,
  UsersService,
} from '../users/users.service.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';
import {
  motivoUsernameInvalido,
  normalizarUsername,
} from '../users/utils/username.js';
import { EmailCodesService } from './email-codes.service.js';
import { LimiteExcedidoException } from './limite-excedido.exception.js';
import {
  LimiteSimpleService,
  type ReglaLimite,
} from './limite-simple.service.js';
import {
  reglaDisponibilidad,
  reglaRegistro,
  reglasEnvioCodigo,
} from './limites.js';
import {
  CODIGO_INCORRECTO,
  DEMASIADAS_CONSULTAS,
  ESPERA_CODIGO,
} from './registro.constants.js';

export type DatosRegistro = {
  email: string;
  password: string;
  username: string;
};

export type Disponibilidad = { disponible: boolean; motivo?: string };

/**
 * Solo una cuenta activa, verificada y que no sea admin recupera la contraseña
 * por email: los admins usan `pnpm admin:usuario` (R37).
 */
const puedeRecuperarContrasena = (cuenta: User | null): cuenta is User =>
  !!cuenta &&
  cuenta.is_active &&
  !!cuenta.email_verified_at &&
  cuenta.role !== 'admin';

/**
 * Registro con email y contraseña (R1-R7), consulta de nombres (R11) y
 * contraseña olvidada (R22-R24). Las respuestas no dependen de que el email
 * tenga cuenta (R6, R22).
 */
@Injectable()
export class RegistroService {
  private readonly logger = new Logger(RegistroService.name);

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly codigos: EmailCodesService,
    private readonly limites: LimiteSimpleService,
    private readonly email: EmailService,
    private readonly auth: AuthService,
  ) {}

  async registrar(
    { email, password, username }: DatosRegistro,
    ip: string,
  ): Promise<void> {
    const correo = normalizeEmail(email);
    const nombre = normalizarUsername(username);
    const motivo = motivoUsernameInvalido(nombre);
    if (motivo) throw new BadRequestException(motivo);

    const registro = reglaRegistro(ip);
    await this.exigirLimite(registro, ESPERA_CODIGO);
    // Valida la contraseña (400 sin contar el intento) y se calcula en todos
    // los casos, para que el tiempo de respuesta no delate si la cuenta existe.
    const password_hash = await this.passwords.hash(password);
    // Un 409 también cuenta: si no, el registro consultaría nombres sin límite.
    await this.limites.sumar(registro);

    const existente = await consultarDependencia(() =>
      this.users.findByEmail(correo),
    );
    await this.exigirNombreLibre(nombre, existente);

    const envio = reglasEnvioCodigo(correo, 'verify_email');
    await this.exigirLimite(envio, ESPERA_CODIGO);

    const pendiente = existente?.email_verified_at
      ? null
      : await this.guardarPendiente(existente, correo, password_hash, nombre);
    if (pendiente) {
      await this.enviarCodigo(pendiente, correo);
    } else {
      // La cuenta ya estaba verificada: se avisa sin tocarla (R6).
      await this.email.enviar({ to: correo, ...emailCuentaExistente() });
    }
    // Solo si el email salió (R36).
    await this.limites.sumar(envio);
  }

  /** Valida el código de verificación e inicia la sesión normal de 8 h. */
  async verificar(email: string, codigo: string): Promise<SesionAbierta> {
    // Antes de gastar el código: sin secreto no se podría abrir la sesión.
    this.auth.comprobarConfiguracion();
    const cuenta = await consultarDependencia(() =>
      this.users.findByEmail(normalizeEmail(email)),
    );
    if (!cuenta || cuenta.email_verified_at || !cuenta.is_active) {
      throw new BadRequestException(CODIGO_INCORRECTO);
    }

    const valido = await consultarDependencia(() =>
      this.codigos.consumir(cuenta.id, 'verify_email', codigo.trim()),
    );
    if (!valido) throw new BadRequestException(CODIGO_INCORRECTO);
    const verificada = await consultarDependencia(() =>
      this.users.marcarVerificado(cuenta.id),
    );
    if (!verificada) throw new BadRequestException(CODIGO_INCORRECTO);

    return this.auth.abrirSesion(cuenta);
  }

  /**
   * Código nuevo para una cuenta pendiente (R4). El límite se aplica igual
   * aunque el email no tenga cuenta, para no revelar cuáles existen.
   */
  async reenviar(email: string): Promise<void> {
    const correo = normalizeEmail(email);
    const envio = reglasEnvioCodigo(correo, 'verify_email');
    await this.exigirLimite(envio, ESPERA_CODIGO);

    const cuenta = await consultarDependencia(() =>
      this.users.findByEmail(correo),
    );
    if (cuenta && !cuenta.email_verified_at) {
      await this.enviarCodigo(cuenta.id, correo);
    }
    await this.limites.sumar(envio);
  }

  /**
   * Código para elegir una contraseña nueva (R22). El límite de envío se
   * consulta y se suma igual aunque el email no tenga cuenta, y no se suma si
   * el email no salió (R36).
   */
  async pedirCodigoContrasena(email: string): Promise<void> {
    const correo = normalizeEmail(email);
    const envio = reglasEnvioCodigo(correo, 'reset_password');
    await this.exigirLimite(envio, ESPERA_CODIGO);

    const cuenta = await consultarDependencia(() =>
      this.users.findByEmail(correo),
    );
    if (puedeRecuperarContrasena(cuenta)) {
      const codigo = await consultarDependencia(() =>
        this.codigos.emitir(cuenta.id, 'reset_password'),
      );
      await this.email.enviar({ to: correo, ...emailCodigoContrasena(codigo) });
    }
    await this.limites.sumar(envio);
  }

  /**
   * Con el código correcto cambia la contraseña y cierra todas las sesiones
   * (R23); a una cuenta sin contraseña le crea una (R24). No abre sesión.
   */
  async restablecerContrasena(
    email: string,
    codigo: string,
    password: string,
  ): Promise<void> {
    // Antes de tocar el código: una contraseña inválida no gasta el intento.
    this.passwords.validar(password);
    const cuenta = await consultarDependencia(() =>
      this.users.findByEmail(normalizeEmail(email)),
    );
    if (!puedeRecuperarContrasena(cuenta)) {
      throw new BadRequestException(CODIGO_INCORRECTO);
    }

    const valido = await consultarDependencia(() =>
      this.codigos.consumir(cuenta.id, 'reset_password', codigo.trim()),
    );
    if (!valido) throw new BadRequestException(CODIGO_INCORRECTO);
    // Incrementa token_version: se cierran todas las sesiones.
    await consultarDependencia(() =>
      this.users.changePassword(cuenta.id, password),
    );

    try {
      await this.email.enviar({
        to: cuenta.email,
        ...emailContrasenaCambiada(),
      });
    } catch {
      // La contraseña ya cambió: el aviso fallido no deshace el cambio.
      this.logger.warn(
        `No se pudo enviar el aviso de contraseña cambiada (usuario ${cuenta.id})`,
      );
    }
  }

  async usernameDisponible(
    username: string,
    ip: string,
  ): Promise<Disponibilidad> {
    const nombre = normalizarUsername(username);
    const motivo = motivoUsernameInvalido(nombre);
    if (motivo) return { disponible: false, motivo };

    const reglas = reglaDisponibilidad(ip);
    await this.exigirLimite(reglas, DEMASIADAS_CONSULTAS);
    await this.limites.sumar(reglas);
    const duenio = await consultarDependencia(() =>
      this.users.findIdByUsername(nombre),
    );
    return duenio
      ? { disponible: false, motivo: USERNAME_EN_USO }
      : { disponible: true };
  }

  private async exigirLimite(
    reglas: ReglaLimite[],
    mensaje: string,
  ): Promise<void> {
    const espera = await this.limites.consultar(reglas);
    if (espera > 0) throw new LimiteExcedidoException(mensaje, espera);
  }

  /**
   * 409 si el nombre es de otra cuenta. El de la propia cuenta pendiente se
   * puede repetir (R7); el de una verificada da 409 igual que con un email
   * nuevo, así la respuesta no revela si el email tiene cuenta.
   */
  private async exigirNombreLibre(
    nombre: string,
    existente: User | null,
  ): Promise<void> {
    const duenio = await consultarDependencia(() =>
      this.users.findIdByUsername(nombre),
    );
    const esPropio =
      !!existente &&
      !existente.email_verified_at &&
      duenio?.id === existente.id;
    if (duenio && !esPropio) throw new ConflictException(USERNAME_EN_USO);
  }

  /**
   * Crea la cuenta pendiente o le reemplaza contraseña y nombre (R7). Devuelve
   * su id, o `null` si mientras tanto quedó verificada.
   */
  private async guardarPendiente(
    existente: User | null,
    correo: string,
    password_hash: string,
    nombre: string,
  ): Promise<string | null> {
    const actualizar = (id: string) =>
      consultarDependencia(() =>
        this.users.actualizarPendiente(id, password_hash, nombre),
      ).then((ok) => (ok ? id : null));

    if (existente) return actualizar(existente.id);
    try {
      return await consultarDependencia(() =>
        this.users.crearPendiente({
          email: correo,
          password_hash,
          username: nombre,
        }),
      );
    } catch (error) {
      // Otro registro simultáneo con el mismo email ganó el alta.
      if (!(error instanceof ConflictException)) throw error;
      if (error.message !== EMAIL_EN_USO) throw error;
      const otra = await consultarDependencia(() =>
        this.users.findByEmail(correo),
      );
      return otra && !otra.email_verified_at ? actualizar(otra.id) : null;
    }
  }

  private async enviarCodigo(userId: string, correo: string): Promise<void> {
    const codigo = await consultarDependencia(() =>
      this.codigos.emitir(userId, 'verify_email'),
    );
    await this.email.enviar({ to: correo, ...emailCodigoVerificacion(codigo) });
  }
}
