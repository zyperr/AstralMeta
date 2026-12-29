import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { AuthService, type SesionAbierta } from '../auth/auth.service.js';
import { consultarDependencia } from '../auth/dependencia.js';
import { EmailService, type MensajeEmail } from '../email/email.service.js';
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
  reglaIntentosCodigo,
  reglaRegistro,
  reglasEnvioCodigo,
} from './limites.js';
import {
  CODIGO_INCORRECTO,
  DEMASIADAS_CONSULTAS,
  DEMASIADOS_INTENTOS,
  ESPERA_CODIGO,
} from './registro.constants.js';

/**
 * Hash bcrypt de un valor aleatorio descartado (el mismo que usa el login). Se
 * compara cuando no hay cuenta pendiente, para que el tiempo no lo delate.
 */
const HASH_FICTICIO =
  '$2b$12$rLX634OQqqcmKVGM9QZYLe3tZt4y4jEao5eknI156Pth/sf/mTqNy';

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
    // Antes del hash: un pedido fuera del límite no gasta bcrypt.
    await this.exigirLimite(registro, ESPERA_CODIGO);
    // Valida la contraseña (400 sin contar el intento) y se calcula en todos
    // los casos, para que el tiempo de respuesta no delate si la cuenta existe.
    const password_hash = await this.passwords.hash(password);
    // Atómico (W2). Un 409 también cuenta: si no, el registro consultaría
    // nombres sin límite.
    await this.reservar(registro, ESPERA_CODIGO);

    const existente = await consultarDependencia(() =>
      this.users.findByEmail(correo),
    );
    await this.exigirNombreLibre(nombre, existente);

    const envio = reglasEnvioCodigo(correo, 'verify_email');
    await this.reservar(envio, ESPERA_CODIGO);
    const mensaje = await this.conCupo(envio, async () => {
      const pendiente = existente?.email_verified_at
        ? null
        : await this.guardarPendiente(existente, correo, password_hash, nombre);
      // La cuenta ya estaba verificada: se avisa sin tocarla (R6).
      if (!pendiente) return emailCuentaExistente();
      const codigo = await consultarDependencia(() =>
        this.codigos.emitir(pendiente, 'verify_email'),
      );
      return emailCodigoVerificacion(codigo);
    });
    this.enviarEnSegundoPlano(
      { to: correo, ...mensaje },
      'del registro',
      envio,
    );
  }

  /**
   * Valida el código y la contraseña vigente de la cuenta pendiente (R7) e
   * inicia la sesión normal de 8 h. Una contraseña distinta gasta el intento
   * igual que un código incorrecto: quien pisó el registro no puede dejar su
   * contraseña en la cuenta de otro, ni la víctima verificar la del atacante.
   */
  async verificar(
    email: string,
    codigo: string,
    password: string,
    ip: string,
  ): Promise<SesionAbierta> {
    // Antes de gastar el código: sin secreto no se podría abrir la sesión.
    this.auth.comprobarConfiguracion();
    const intentos = reglaIntentosCodigo(ip, 'verify_email');
    await this.exigirLimite(intentos, DEMASIADOS_INTENTOS);
    const cuenta = await consultarDependencia(() =>
      this.users.findByEmailWithPassword(normalizeEmail(email)),
    );
    const hash =
      cuenta && !cuenta.email_verified_at && cuenta.is_active
        ? cuenta.password_hash
        : null;
    // Siempre se compara: el tiempo no puede delatar si hay cuenta pendiente.
    const claveCorrecta = await this.passwords.verify(
      password,
      hash ?? HASH_FICTICIO,
    );
    if (!cuenta || !hash) return this.rechazarCodigo(intentos);

    const valido = await consultarDependencia(() =>
      this.codigos.consumir(
        cuenta.id,
        'verify_email',
        codigo.trim(),
        claveCorrecta,
      ),
    );
    if (!valido) return this.rechazarCodigo(intentos);
    // Con el hash comparado: si otro registro lo cambió recién, no verifica.
    const verificada = await consultarDependencia(() =>
      this.users.marcarVerificado(cuenta.id, hash),
    );
    if (!verificada) return this.rechazarCodigo(intentos);

    return this.auth.abrirSesion(cuenta);
  }

  /**
   * Código nuevo para una cuenta pendiente (R4). El límite se aplica igual
   * aunque el email no tenga cuenta, para no revelar cuáles existen.
   */
  async reenviar(email: string): Promise<void> {
    const correo = normalizeEmail(email);
    const envio = reglasEnvioCodigo(correo, 'verify_email');
    await this.reservar(envio, ESPERA_CODIGO);

    const codigo = await this.conCupo(envio, async () => {
      const cuenta = await consultarDependencia(() =>
        this.users.findByEmail(correo),
      );
      if (!cuenta || cuenta.email_verified_at) return null;
      return consultarDependencia(() =>
        this.codigos.emitir(cuenta.id, 'verify_email'),
      );
    });
    if (codigo) {
      this.enviarEnSegundoPlano(
        { to: correo, ...emailCodigoVerificacion(codigo) },
        'del código de verificación',
        envio,
      );
    }
  }

  /**
   * Código para elegir una contraseña nueva (R22). El límite de envío se
   * reserva igual aunque el email no tenga cuenta, y se devuelve si el email
   * no salió (R36).
   */
  async pedirCodigoContrasena(email: string): Promise<void> {
    const correo = normalizeEmail(email);
    const envio = reglasEnvioCodigo(correo, 'reset_password');
    await this.reservar(envio, ESPERA_CODIGO);

    const codigo = await this.conCupo(envio, async () => {
      const cuenta = await consultarDependencia(() =>
        this.users.findByEmail(correo),
      );
      if (!puedeRecuperarContrasena(cuenta)) return null;
      return consultarDependencia(() =>
        this.codigos.emitir(cuenta.id, 'reset_password'),
      );
    });
    if (codigo) {
      this.enviarEnSegundoPlano(
        { to: correo, ...emailCodigoContrasena(codigo) },
        'del código de contraseña',
        envio,
      );
    }
  }

  /**
   * Con el código correcto cambia la contraseña y cierra todas las sesiones
   * (R23); a una cuenta sin contraseña le crea una (R24). No abre sesión.
   */
  async restablecerContrasena(
    email: string,
    codigo: string,
    password: string,
    ip: string,
  ): Promise<void> {
    // Antes de tocar el código: una contraseña inválida no gasta el intento.
    this.passwords.validar(password);
    const intentos = reglaIntentosCodigo(ip, 'reset_password');
    await this.exigirLimite(intentos, DEMASIADOS_INTENTOS);
    const cuenta = await consultarDependencia(() =>
      this.users.findByEmail(normalizeEmail(email)),
    );
    if (!puedeRecuperarContrasena(cuenta)) {
      return this.rechazarCodigo(intentos);
    }

    const valido = await consultarDependencia(() =>
      this.codigos.consumir(cuenta.id, 'reset_password', codigo.trim()),
    );
    if (!valido) return this.rechazarCodigo(intentos);
    // Incrementa token_version: se cierran todas las sesiones.
    await consultarDependencia(() =>
      this.users.changePassword(cuenta.id, password),
    );

    // La contraseña ya cambió: el aviso fallido no deshace el cambio.
    this.enviarEnSegundoPlano(
      { to: cuenta.email, ...emailContrasenaCambiada() },
      `del aviso de contraseña cambiada (usuario ${cuenta.id})`,
    );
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

  /**
   * El mismo 400 para todo código rechazado; suma al límite por IP exista o no
   * la cuenta (R3).
   */
  private async rechazarCodigo(reglas: ReglaLimite[]): Promise<never> {
    await this.limites.sumar(reglas);
    throw new BadRequestException(CODIGO_INCORRECTO);
  }

  private async exigirLimite(
    reglas: ReglaLimite[],
    mensaje: string,
  ): Promise<void> {
    const espera = await this.limites.consultar(reglas);
    if (espera > 0) throw new LimiteExcedidoException(mensaje, espera);
  }

  /** Comprueba y suma en un solo paso: pedidos en paralelo no lo pasan (W2). */
  private async reservar(
    reglas: ReglaLimite[],
    mensaje: string,
  ): Promise<void> {
    const espera = await this.limites.reservar(reglas);
    if (espera > 0) throw new LimiteExcedidoException(mensaje, espera);
  }

  /** Si el trabajo falla (base caída, 409), el email no sale: devuelve el cupo. */
  private async conCupo<T>(
    cupo: ReglaLimite[],
    trabajo: () => Promise<T>,
  ): Promise<T> {
    try {
      return await trabajo();
    } catch (error) {
      await this.devolverCupo(cupo);
      throw error;
    }
  }

  /** Nunca falla: sin Redis el cupo vence solo con su ventana. */
  private async devolverCupo(cupo: ReglaLimite[]): Promise<void> {
    try {
      await this.limites.liberar(cupo);
    } catch {
      this.logger.warn('No se pudo devolver el cupo de envío de códigos');
    }
  }

  /**
   * Envía sin esperar a Resend (R36): la respuesta no depende del envío ni
   * delata qué emails tienen cuenta. Si falla, se registra sin el email ni el
   * código y se devuelve el cupo de envío. Nunca deja un rechazo sin manejar.
   */
  private enviarEnSegundoPlano(
    mensaje: MensajeEmail,
    descripcion: string,
    cupo?: ReglaLimite[],
  ): void {
    void (async () => {
      try {
        await this.email.enviar(mensaje);
      } catch {
        this.logger.warn(`No se pudo enviar el email ${descripcion}`);
        if (cupo) await this.devolverCupo(cupo);
      }
    })();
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
}
