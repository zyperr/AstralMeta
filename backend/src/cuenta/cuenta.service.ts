import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { SESION_INVALIDA } from '../auth/auth.constants.js';
import { AuthService, type SesionAbierta } from '../auth/auth.service.js';
import type { Sesion } from '../auth/auth.types.js';
import { consultarDependencia } from '../auth/dependencia.js';
import { EmailService } from '../email/email.service.js';
import {
  emailBorradoProgramado,
  emailCodigoContrasena,
  emailContrasenaCambiada,
  emailContrasenaQuitada,
  emailMetodoQuitado,
  type ContenidoEmail,
} from '../email/email.templates.js';
import { confirmacionRequerida } from '../oauth/oauth.constants.js';
import { PROVEEDORES } from '../oauth/proveedores.js';
import { ReautenticacionService } from '../oauth/reautenticacion.service.js';
import { EmailCodesService } from '../registro/email-codes.service.js';
import {
  conCupo,
  devolverCupo,
  enviarEnSegundoPlano,
} from '../registro/envios.js';
import { LimiteExcedidoException } from '../registro/limite-excedido.exception.js';
import {
  LimiteSimpleService,
  type ReglaLimite,
} from '../registro/limite-simple.service.js';
import { reglasEnvioCodigo } from '../registro/limites.js';
import {
  CODIGO_INCORRECTO,
  ESPERA_CODIGO,
} from '../registro/registro.constants.js';
import { PasswordService } from '../users/password.service.js';
import type { OAuthProvider } from '../users/user.constants.js';
import {
  type CuentaCompleta,
  USERNAME_EN_USO,
  UsersService,
} from '../users/users.service.js';
import {
  DIAS_GRACIA_BORRADO,
  borradoProgramadoPara,
  sumarDias,
} from '../users/utils/borrado.js';
import {
  motivoUsernameInvalido,
  normalizarUsername,
} from '../users/utils/username.js';
import {
  ADMIN_CONSERVA_CONTRASENA,
  ADMIN_NO_SE_BORRA,
  BORRADO_YA_PROGRAMADO,
  CONFIRMAR_CON_PROVEEDOR,
  CONTRASENA_INCORRECTA,
  DEMASIADOS_INTENTOS_CONTRASENA,
  DIAS_ENTRE_CAMBIOS_DE_USERNAME,
  FALTA_CODIGO,
  FALTA_CONTRASENA,
  metodoNoVinculado,
  reautenticacionRequerida,
  SIN_BORRADO,
  SIN_CONTRASENA,
  ULTIMO_METODO,
  USERNAME_IGUAL,
  USERNAME_NO_COINCIDE,
  usernameBloqueado,
  YA_TIENE_CONTRASENA,
} from './cuenta.constants.js';

/** Lo que muestra `/cuenta` (R25). Las fechas van en ISO. */
export type VistaCuenta = {
  email: string;
  username: string | null;
  tienePassword: boolean;
  metodos: OAuthProvider[];
  usernameCambiableDesde: string | null;
  borradoProgramadoPara: string | null;
  /** Esta sesión confirmó su identidad en los últimos 10 minutos (B-004). */
  identidadConfirmada: boolean;
};

export type DatosCambioContrasena = {
  actual?: string;
  codigo?: string;
  nueva: string;
};

/**
 * Comprobaciones de contraseña al cambiarla, confirmar o borrar la cuenta: 10
 * por hora por usuario. Cada comprobación reserva un uso y lo devuelve si la
 * contraseña es correcta, así que solo quedan los rechazos.
 */
const reglaContrasena = (userId: string): ReglaLimite[] => [
  { clave: `rl:cuenta:clave:${userId}`, limite: 10, ventanaSegundos: 60 * 60 },
];

/** Desde cuándo se puede volver a cambiar el nombre, o `null` si ya se puede. */
function cambiableDesde(cuenta: CuentaCompleta, ahora = new Date()) {
  if (!cuenta.username_changed_at) return null;
  const desde = sumarDias(
    cuenta.username_changed_at,
    DIAS_ENTRE_CAMBIOS_DE_USERNAME,
  );
  return desde.getTime() > ahora.getTime() ? desde : null;
}

function vista(
  cuenta: CuentaCompleta,
  identidadConfirmada: boolean,
): VistaCuenta {
  return {
    email: cuenta.email,
    username: cuenta.username,
    tienePassword: cuenta.password_hash !== null,
    metodos: cuenta.metodos,
    usernameCambiableDesde: cambiableDesde(cuenta)?.toISOString() ?? null,
    borradoProgramadoPara: borradoProgramadoPara(cuenta.deletion_scheduled_at),
    identidadConfirmada,
  };
}

/**
 * Configuración de la cuenta del jugador (US-24, T6): nombre de usuario (R10),
 * contraseña (R28), métodos de acceso (R27) y borrado con gracia (R29-R33).
 */
@Injectable()
export class CuentaService {
  private readonly logger = new Logger(CuentaService.name);

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly auth: AuthService,
    private readonly codigos: EmailCodesService,
    private readonly limites: LimiteSimpleService,
    private readonly email: EmailService,
    private readonly reautenticacion: ReautenticacionService,
  ) {}

  async ver(userId: string, jti: string): Promise<VistaCuenta> {
    const cuenta = await this.cuenta(userId);
    return vista(cuenta, await this.reautenticacion.vigente(userId, jti));
  }

  /**
   * B-004: confirma con la contraseña que esta sesión es la dueña de la cuenta
   * y deja la marca 10 minutos. Usa el mismo límite de contraseñas. Una cuenta
   * sin contraseña confirma con su proveedor.
   */
  async confirmarIdentidad(
    userId: string,
    jti: string,
    password: string | undefined,
  ): Promise<void> {
    const cuenta = await this.cuenta(userId);
    if (cuenta.password_hash === null) {
      throw new BadRequestException(CONFIRMAR_CON_PROVEEDOR);
    }
    await this.comprobarContrasena(cuenta, password);
    await this.reautenticacion.marcar(cuenta.id, jti, 'password');
  }

  /** R8-R10: una vez cada 30 días; el nombre anterior queda libre. */
  async cambiarUsername(userId: string, jti: string, username: string) {
    const nombre = normalizarUsername(username);
    const motivo = motivoUsernameInvalido(nombre);
    if (motivo) throw new BadRequestException(motivo);
    const cuenta = await this.cuenta(userId);
    if (cuenta.username === nombre) {
      throw new BadRequestException(USERNAME_IGUAL);
    }
    const desde = cambiableDesde(cuenta);
    if (desde) throw new BadRequestException(usernameBloqueado(desde));
    const duenio = await consultarDependencia(() =>
      this.users.findIdByUsername(nombre),
    );
    if (duenio) throw new ConflictException(USERNAME_EN_USO);

    // El UPDATE vuelve a exigir los 30 días: dos cambios en paralelo no pasan.
    const limite = sumarDias(new Date(), -DIAS_ENTRE_CAMBIOS_DE_USERNAME);
    const cambiado = await consultarDependencia(() =>
      this.users.cambiarUsername(userId, nombre, limite),
    );
    const actual = await this.cuenta(userId);
    if (!cambiado) {
      const bloqueo = cambiableDesde(actual);
      throw new BadRequestException(
        bloqueo ? usernameBloqueado(bloqueo) : USERNAME_EN_USO,
      );
    }
    return vista(actual, await this.reautenticacion.vigente(userId, jti));
  }

  /**
   * Código para crear la contraseña de una cuenta que no tiene (R28), con el
   * mismo límite de envío que los demás códigos (R4). Se envía en segundo
   * plano; si falla, el cupo no se devuelve (R36).
   */
  async pedirCodigoContrasena(userId: string): Promise<void> {
    const cuenta = await this.cuenta(userId);
    if (cuenta.password_hash !== null) {
      throw new ConflictException(YA_TIENE_CONTRASENA);
    }
    const envio = reglasEnvioCodigo(cuenta.email, 'reset_password');
    const espera = await this.limites.reservar(envio);
    if (espera > 0) throw new LimiteExcedidoException(ESPERA_CODIGO, espera);

    const codigo = await conCupo(this.limites, this.logger, envio, () =>
      consultarDependencia(() =>
        this.codigos.emitir(cuenta.id, 'reset_password'),
      ),
    );
    enviarEnSegundoPlano(
      this.email,
      this.logger,
      { to: cuenta.email, ...emailCodigoContrasena(codigo) },
      'del código de contraseña de la cuenta',
    );
  }

  /**
   * Cambia la contraseña con la actual, o con un código si no tenía (R28).
   * Incrementa `token_version` y devuelve la sesión actual firmada de nuevo
   * con el mismo vencimiento: se cierran solo las demás.
   */
  async cambiarContrasena(
    userId: string,
    sesion: Sesion,
    { actual, codigo, nueva }: DatosCambioContrasena,
  ): Promise<Omit<SesionAbierta, 'usuario'>> {
    // Antes de comprobar nada: una contraseña inválida no gasta el intento.
    this.passwords.validar(nueva);
    const cuenta = await this.cuenta(userId);
    if (cuenta.password_hash !== null) {
      await this.comprobarContrasena(cuenta, actual);
    } else {
      if (!codigo) throw new BadRequestException(FALTA_CODIGO);
      const valido = await consultarDependencia(() =>
        this.codigos.consumir(cuenta.id, 'reset_password', codigo.trim()),
      );
      if (!valido) throw new BadRequestException(CODIGO_INCORRECTO);
    }

    await consultarDependencia(() =>
      this.users.changePassword(cuenta.id, nueva),
    );
    const renovada = await this.auth.reemitirSesion(cuenta.id, sesion);
    enviarEnSegundoPlano(
      this.email,
      this.logger,
      { to: cuenta.email, ...emailContrasenaCambiada() },
      `del aviso de contraseña cambiada (usuario ${cuenta.id})`,
    );
    return renovada;
  }

  /**
   * R27: quita Google o Discord salvo que sea el último método. Exige la
   * confirmación reciente de esta sesión (B-004) y avisa por email.
   */
  async quitarIdentidad(userId: string, jti: string, provider: OAuthProvider) {
    const cuenta = await this.cuenta(userId);
    await this.exigirConfirmacion(userId, jti);
    const resultado = await consultarDependencia(() =>
      this.users.quitarMetodo(userId, provider),
    );
    if (resultado === 'inexistente') {
      throw new NotFoundException(
        metodoNoVinculado(PROVEEDORES[provider].nombre),
      );
    }
    if (resultado === 'ultimo') throw new ConflictException(ULTIMO_METODO);
    this.avisarA(
      cuenta,
      emailMetodoQuitado(PROVEEDORES[provider].nombre),
      'del aviso de método quitado',
    );
  }

  /**
   * R27, R37: quita la contraseña salvo que sea el último método o un admin.
   * Exige la confirmación reciente de esta sesión (B-004) y avisa por email.
   */
  async quitarContrasena(userId: string, jti: string) {
    // Un admin recibe su propio error, no el de la confirmación (R37).
    const cuenta = await this.cuenta(userId);
    if (cuenta.role === 'admin') {
      throw new ForbiddenException(ADMIN_CONSERVA_CONTRASENA);
    }
    await this.exigirConfirmacion(userId, jti);
    const resultado = await consultarDependencia(() =>
      this.users.quitarMetodo(userId, 'password'),
    );
    if (resultado === 'admin') {
      throw new ForbiddenException(ADMIN_CONSERVA_CONTRASENA);
    }
    if (resultado === 'inexistente') {
      throw new NotFoundException(SIN_CONTRASENA);
    }
    if (resultado === 'ultimo') throw new ConflictException(ULTIMO_METODO);
    this.avisarA(
      cuenta,
      emailContrasenaQuitada(),
      'del aviso de contraseña quitada',
    );
  }

  /**
   * R29-R33: confirma la identidad (contraseña, o haber vuelto a ingresar con
   * el proveedor) y el nombre escrito; programa el borrado a 14 días, cierra
   * todas las sesiones y avisa por email en segundo plano.
   */
  async borrar(
    userId: string,
    jti: string,
    username: string,
    password: string | undefined,
  ): Promise<{ borradoProgramadoPara: string }> {
    const cuenta = await this.cuenta(userId);
    if (cuenta.role === 'admin')
      throw new ForbiddenException(ADMIN_NO_SE_BORRA);
    if (cuenta.deletion_scheduled_at) {
      throw new ConflictException(BORRADO_YA_PROGRAMADO);
    }
    if (normalizarUsername(username) !== cuenta.username) {
      throw new BadRequestException(USERNAME_NO_COINCIDE);
    }
    if (cuenta.password_hash !== null) {
      await this.comprobarContrasena(cuenta, password);
    } else {
      // Se gasta solo después de comprobar el nombre.
      const confirmada = await this.reautenticacion.consumir(cuenta.id, jti);
      if (!confirmada) throw reautenticacionRequerida();
    }

    const programado = await consultarDependencia(() =>
      this.users.programarBorrado(cuenta.id),
    );
    if (!programado) throw new ConflictException(BORRADO_YA_PROGRAMADO);
    const definitivo = sumarDias(programado, DIAS_GRACIA_BORRADO);
    enviarEnSegundoPlano(
      this.email,
      this.logger,
      { to: cuenta.email, ...emailBorradoProgramado(definitivo) },
      `del aviso de borrado programado (usuario ${cuenta.id})`,
    );
    return { borradoProgramadoPara: definitivo.toISOString() };
  }

  /** R31: cancelar durante la gracia. */
  async cancelarBorrado(userId: string): Promise<void> {
    const cancelado = await consultarDependencia(() =>
      this.users.cancelarBorrado(userId),
    );
    if (!cancelado) throw new ConflictException(SIN_BORRADO);
  }

  /**
   * 400 sin contraseña; 429 tras 10 incorrectas por hora; 401 si no coincide.
   * Reserva el intento antes de bcrypt (atómico: pedidos en paralelo no pasan
   * el límite) y lo devuelve solo si la contraseña es correcta: un fallo de la
   * base o de bcrypt no cuenta como acierto (B-003).
   */
  private async comprobarContrasena(
    cuenta: CuentaCompleta,
    password: string | undefined,
  ): Promise<void> {
    if (!password) throw new BadRequestException(FALTA_CONTRASENA);
    const reglas = reglaContrasena(cuenta.id);
    const espera = await this.limites.reservar(reglas);
    if (espera > 0) {
      throw new LimiteExcedidoException(DEMASIADOS_INTENTOS_CONTRASENA, espera);
    }
    const coincide = await this.passwords.verify(
      password,
      cuenta.password_hash!,
    );
    if (!coincide) throw new UnauthorizedException(CONTRASENA_INCORRECTA);
    await devolverCupo(this.limites, this.logger, reglas);
  }

  /** 403 si esta sesión no confirmó su identidad en los últimos 10 minutos. No gasta la marca. */
  private async exigirConfirmacion(userId: string, jti: string) {
    if (!(await this.reautenticacion.vigente(userId, jti))) {
      throw confirmacionRequerida();
    }
  }

  /** Avisa por email en segundo plano, sin ids del proveedor ni códigos. */
  private avisarA(
    cuenta: CuentaCompleta,
    contenido: ContenidoEmail,
    descripcion: string,
  ): void {
    enviarEnSegundoPlano(
      this.email,
      this.logger,
      { to: cuenta.email, ...contenido },
      `${descripcion} (usuario ${cuenta.id})`,
    );
  }

  private async cuenta(userId: string): Promise<CuentaCompleta> {
    const cuenta = await consultarDependencia(() =>
      this.users.findCuenta(userId),
    );
    if (!cuenta) throw new UnauthorizedException(SESION_INVALIDA);
    return cuenta;
  }
}
