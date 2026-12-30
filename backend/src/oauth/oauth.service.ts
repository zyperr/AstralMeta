import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NO_AUTENTICADO, SESION_INVALIDA } from '../auth/auth.constants.js';
import { AuthService, type SesionAbierta } from '../auth/auth.service.js';
import { consultarDependencia } from '../auth/dependencia.js';
import { EmailService } from '../email/email.service.js';
import {
  emailMetodoVinculado,
  type ContenidoEmail,
} from '../email/email.templates.js';
import { enviarEnSegundoPlano } from '../registro/envios.js';
import { LimiteExcedidoException } from '../registro/limite-excedido.exception.js';
import {
  LimiteSimpleService,
  type ReglaLimite,
} from '../registro/limite-simple.service.js';
import { DEMASIADAS_CONSULTAS } from '../registro/registro.constants.js';
import {
  OAUTH_PROVIDERS,
  type OAuthProvider,
} from '../users/user.constants.js';
import {
  EMAIL_EN_USO,
  IDENTIDAD_EN_OTRA_CUENTA,
  PROVEEDOR_YA_VINCULADO,
  USERNAME_EN_USO,
  UsersService,
  type SessionState,
} from '../users/users.service.js';
import {
  motivoUsernameInvalido,
  normalizarUsername,
} from '../users/utils/username.js';
import type { ModoOAuth } from './dto/oauth.dto.js';
import { ErrorProveedor, OAuthHttpClient } from './oauth-http.client.js';
import { OAuthEstadoService } from './oauth-estado.js';
import { ReautenticacionService } from './reautenticacion.service.js';
import {
  adminSinOAuth,
  confirmacionRequerida,
  cuentaInactiva,
  DURACION_ESTADO_SEGUNDOS,
  DURACION_PENDIENTE_SEGUNDOS,
  emailExistente,
  emailNoVerificadoProveedor,
  identidadEnOtraCuenta,
  oauthInvalido,
  proveedorCaido,
  proveedorNoConfigurado,
  proveedorYaVinculado,
  reautenticacionInvalida,
} from './oauth.constants.js';
import {
  type ConfigProveedor,
  type IdentidadProveedor,
  leerConfiguracion,
  leerIdentidad,
  PROVEEDORES,
} from './proveedores.js';

/** 32 bytes aleatorios en base64url: state, verifier, vínculo y pendiente. */
const aleatorio = () => randomBytes(32).toString('base64url');
const FORMATO_ALEATORIO = /^[A-Za-z0-9_-]{43}$/;
const sha256 = (valor: string) => createHash('sha256').update(valor);

const claveEstado = (state: string) => `auth:oauth:state:${state}`;
const clavePendiente = (pendiente: string) =>
  `auth:oauth:pendiente:${pendiente}`;

/** Parámetro `prompt` del modo `confirmar` (A-004/B-006). */
const PROMPT_CONFIRMAR: Record<OAuthProvider, string> = {
  google: 'select_account',
  discord: 'consent',
};

/** Inicios de flujo desde una IP: 20 por minuto. */
const reglaInicio = (ip: string): ReglaLimite[] => [
  { clave: `rl:oauth:inicio:ip:${ip}`, limite: 20, ventanaSegundos: 60 },
];

/** Lo que se guarda en Redis al iniciar. Nunca el vínculo en claro. */
type EstadoOAuth = {
  provider: OAuthProvider;
  modo: ModoOAuth;
  verifier: string;
  vinculoHash: string;
  userId?: string;
  /** Con `vincular` y `confirmar`: ata el flujo a la sesión que lo inició (A-002). */
  tokenVersion?: number;
  jti?: string;
};

/** Registro pendiente de elegir nombre: solo el id y el email (R13, R18). */
type PendienteOAuth = {
  provider: OAuthProvider;
  providerUserId: string;
  email: string;
  /** Milisegundos: permite devolverlo con el tiempo que le quedaba. */
  vence: number;
};

const esProveedor = (valor: unknown): valor is OAuthProvider =>
  (OAUTH_PROVIDERS as readonly unknown[]).includes(valor);

function comoEstado(valor: unknown): EstadoOAuth | null {
  const v = valor as Partial<EstadoOAuth> | null;
  if (
    !v ||
    !esProveedor(v.provider) ||
    typeof v.verifier !== 'string' ||
    typeof v.vinculoHash !== 'string'
  ) {
    return null;
  }
  if (v.modo === 'ingresar') return v as EstadoOAuth;
  if (
    (v.modo === 'vincular' || v.modo === 'confirmar') &&
    typeof v.userId === 'string' &&
    typeof v.tokenVersion === 'number' &&
    typeof v.jti === 'string'
  ) {
    return v as EstadoOAuth;
  }
  return null;
}

function comoPendiente(valor: unknown): PendienteOAuth | null {
  const v = valor as Partial<PendienteOAuth> | null;
  return v &&
    esProveedor(v.provider) &&
    typeof v.providerUserId === 'string' &&
    typeof v.email === 'string' &&
    typeof v.vence === 'number'
    ? (v as PendienteOAuth)
    : null;
}

/** Compara hashes hex de igual largo sin depender del contenido. */
function mismoVinculo(vinculo: string, hashGuardado: string): boolean {
  const recibido = sha256(vinculo).digest();
  const guardado = Buffer.from(hashGuardado, 'hex');
  return (
    guardado.length === recibido.length && timingSafeEqual(recibido, guardado)
  );
}

export type ResultadoCallback =
  | { resultado: 'sesion'; sesion: SesionAbierta }
  | { resultado: 'vinculado' }
  | { resultado: 'confirmado' }
  | { resultado: 'elegir_usuario'; pendiente: string };

/**
 * Ingreso, registro y vínculo con Google y Discord (R12-R18, R26, R37). Lo
 * llama solo el servidor de Next: el navegador nunca habla con la API.
 */
@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly estado: OAuthEstadoService,
    private readonly limites: LimiteSimpleService,
    private readonly http: OAuthHttpClient,
    private readonly config: ConfigService,
    private readonly reautenticacion: ReautenticacionService,
    private readonly email: EmailService,
  ) {}

  /**
   * URL de autorización con `state` y PKCE S256, y el `vinculo` que Next guarda
   * en una cookie para atar el flujo al navegador. Vincular y confirmar
   * exigen sesión.
   */
  async iniciar(
    provider: OAuthProvider,
    modo: ModoOAuth,
    ip: string,
    token: unknown,
  ): Promise<{ url: string; vinculo: string }> {
    const configuracion = this.configuracion(provider);
    const reglas = reglaInicio(ip);
    const espera = await this.limites.consultar(reglas);
    if (espera > 0) {
      throw new LimiteExcedidoException(DEMASIADAS_CONSULTAS, espera);
    }
    const sesion =
      modo === 'ingresar' ? undefined : await this.cuentaDeSesion(token);
    // Vincular exige una confirmación reciente de esta sesión (B-004).
    if (sesion && modo === 'vincular') {
      if (!(await this.reautenticacion.vigente(sesion.userId, sesion.jti))) {
        throw confirmacionRequerida();
      }
    }

    const state = aleatorio();
    const verifier = aleatorio();
    const vinculo = aleatorio();
    const datos: EstadoOAuth = {
      provider,
      modo,
      verifier,
      vinculoHash: sha256(vinculo).digest('hex'),
      ...sesion,
    };
    await this.estado.guardar(
      claveEstado(state),
      datos,
      DURACION_ESTADO_SEGUNDOS,
    );
    await this.limites.sumar(reglas);

    const url = new URL(PROVEEDORES[provider].autorizacion);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: configuracion.clientId,
      redirect_uri: configuracion.redirectUri,
      scope: PROVEEDORES[provider].scope,
      state,
      code_challenge: sha256(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      // Solo al confirmar: que el proveedor lo haga visible (A-004). Google no
      // ofrece pedir la contraseña; no hay garantía de que la pida.
      ...(modo === 'confirmar' && { prompt: PROMPT_CONFIRMAR[provider] }),
    }).toString();
    return { url: url.toString(), vinculo };
  }

  /**
   * Gasta el `state` (R15), cambia el código por un token con PKCE, lee la
   * identidad y descarta el token (R18).
   */
  async callback(
    provider: OAuthProvider,
    code: string,
    state: string,
    vinculo: string,
  ): Promise<ResultadoCallback> {
    // Antes de gastar el state: sin configuración no se podría terminar.
    const configuracion = this.configuracion(provider);
    this.auth.comprobarConfiguracion();
    if (!FORMATO_ALEATORIO.test(state)) throw oauthInvalido();

    const datos = comoEstado(await this.estado.tomar(claveEstado(state)));
    if (
      !datos ||
      datos.provider !== provider ||
      !mismoVinculo(vinculo, datos.vinculoHash)
    ) {
      throw oauthInvalido();
    }

    const identidad = await this.identidad(
      provider,
      configuracion,
      code,
      datos.verifier,
    );
    if (!identidad.verificado || !identidad.email) {
      throw emailNoVerificadoProveedor(PROVEEDORES[provider].nombre);
    }
    const verificada = { ...identidad, email: identidad.email };

    switch (datos.modo) {
      case 'vincular':
        return this.vincular(provider, datos, verificada);
      case 'confirmar':
        return this.confirmar(provider, datos, verificada);
      default:
        return this.ingresar(provider, verificada);
    }
  }

  /**
   * Crea la cuenta verificada sin contraseña y su método, y abre sesión de
   * 8 h; en la misma transacción borra la cuenta pendiente con ese email (W3).
   * Un nombre inválido o tomado no gasta el pendiente. El nombre de la cuenta
   * pendiente con ese email se puede elegir: se libera en la misma transacción.
   */
  async completar(pendiente: string, username: string): Promise<SesionAbierta> {
    this.auth.comprobarConfiguracion();
    if (!FORMATO_ALEATORIO.test(pendiente)) throw oauthInvalido();
    const clave = clavePendiente(pendiente);
    // Sin un pendiente válido no se revela nada del nombre.
    const leido = comoPendiente(await this.estado.leer(clave));
    if (!leido) throw oauthInvalido();

    const nombre = normalizarUsername(username);
    const motivo = motivoUsernameInvalido(nombre);
    if (motivo) throw new BadRequestException(motivo);
    const duenio = await consultarDependencia(() =>
      this.users.findIdByUsername(nombre),
    );
    if (duenio && !(await this.esDeLaPendiente(duenio.id, leido.email))) {
      throw new ConflictException(USERNAME_EN_USO);
    }

    const datos = comoPendiente(await this.estado.tomar(clave));
    if (!datos) throw oauthInvalido();

    let id: string;
    try {
      id = await consultarDependencia(() =>
        this.users.crearConIdentidad({
          email: datos.email,
          username: nombre,
          provider: datos.provider,
          provider_user_id: datos.providerUserId,
        }),
      );
    } catch (error) {
      if (
        (esConflicto(error) && !esConflictoDeCuenta(error)) ||
        error instanceof ServiceUnavailableException
      ) {
        // Otro alta tomó el nombre, o cayó una dependencia (A-006): no se
        // creó nada y puede reintentar.
        await this.devolverPendiente(clave, datos);
      }
      throw traducirConflicto(error, datos.provider);
    }

    const cuenta = await consultarDependencia(() =>
      this.users.findSessionState(id),
    );
    if (!cuenta) throw oauthInvalido();
    return this.auth.abrirSesion(cuenta);
  }

  /** R16, R17: inicia sesión, o pide el nombre si no hay cuenta. */
  private async ingresar(
    provider: OAuthProvider,
    identidad: IdentidadVerificada,
  ): Promise<ResultadoCallback> {
    const vinculada = await consultarDependencia(() =>
      this.users.findIdentidad(provider, identidad.id),
    );
    if (vinculada) {
      const cuenta = await this.cuentaHabilitada(vinculada.user_id);
      return {
        resultado: 'sesion',
        sesion: await this.auth.abrirSesion(cuenta),
      };
    }

    // Solo una cuenta verificada bloquea (W3): una pendiente no probó que el
    // email sea suyo, y `completar` la reemplaza.
    const existente = await consultarDependencia(() =>
      this.users.findByEmail(identidad.email),
    );
    if (existente?.email_verified_at) {
      throw emailExistente(PROVEEDORES[provider].nombre);
    }

    const pendiente = aleatorio();
    const datos: PendienteOAuth = {
      provider,
      providerUserId: identidad.id,
      email: identidad.email,
      vence: Date.now() + DURACION_PENDIENTE_SEGUNDOS * 1000,
    };
    await this.estado.guardar(
      clavePendiente(pendiente),
      datos,
      DURACION_PENDIENTE_SEGUNDOS,
    );
    return { resultado: 'elegir_usuario', pendiente };
  }

  /**
   * `true` si el nombre es de la cuenta pendiente con ese email: `crearConIdentidad`
   * la borra antes del alta (W3).
   */
  private async esDeLaPendiente(
    duenioId: string,
    email: string,
  ): Promise<boolean> {
    const existente = await consultarDependencia(() =>
      this.users.findByEmail(email),
    );
    return (
      !!existente &&
      existente.id === duenioId &&
      !existente.email_verified_at &&
      existente.role === 'user'
    );
  }

  /**
   * R29: la identidad tiene que estar vinculada a la cuenta que inició el
   * flujo. Deja la confirmación 10 minutos para la sesión que lo inició
   * (borrar la cuenta, vincular o quitar métodos).
   */
  private async confirmar(
    provider: OAuthProvider,
    datos: EstadoOAuth,
    identidad: IdentidadVerificada,
  ): Promise<ResultadoCallback> {
    const cuenta = await this.cuentaDelFlujo(datos);
    const vinculada = await consultarDependencia(() =>
      this.users.findIdentidad(provider, identidad.id),
    );
    if (vinculada?.user_id !== cuenta.id) {
      throw reautenticacionInvalida(PROVEEDORES[provider].nombre);
    }
    await this.reautenticacion.marcar(cuenta.id, datos.jti!, provider);
    return { resultado: 'confirmado' };
  }

  /** R26: vincula el método a la cuenta que inició el flujo. */
  private async vincular(
    provider: OAuthProvider,
    datos: EstadoOAuth,
    identidad: IdentidadVerificada,
  ): Promise<ResultadoCallback> {
    const cuenta = await this.cuentaDelFlujo(datos);
    const vinculada = await consultarDependencia(() =>
      this.users.findIdentidad(provider, identidad.id),
    );
    if (vinculada) {
      if (vinculada.user_id === cuenta.id) return { resultado: 'vinculado' };
      throw identidadEnOtraCuenta();
    }
    try {
      await consultarDependencia(() =>
        this.users.vincularIdentidad({
          user_id: cuenta.id,
          provider,
          provider_user_id: identidad.id,
          email: identidad.email,
        }),
      );
    } catch (error) {
      throw traducirConflicto(error, provider);
    }
    this.avisar(
      cuenta,
      emailMetodoVinculado(PROVEEDORES[provider].nombre),
      'del aviso de método vinculado',
    );
    return { resultado: 'vinculado' };
  }

  /**
   * La cuenta del flujo de vincular o confirmar, solo si la sesión que lo
   * inició sigue vigente: misma `token_version` y `jti` sin revocar (A-002).
   */
  private async cuentaDelFlujo(datos: EstadoOAuth): Promise<SessionState> {
    const cuenta = await this.cuentaHabilitada(datos.userId!);
    if (
      cuenta.token_version !== datos.tokenVersion ||
      (await this.auth.estaRevocada(datos.jti!))
    ) {
      throw oauthInvalido();
    }
    return cuenta;
  }

  /** Avisa por email en segundo plano, sin ids del proveedor. */
  private avisar(
    cuenta: SessionState,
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

  /** Cuenta activa y no admin (R37). Una cuenta borrada invalida el flujo. */
  private async cuentaHabilitada(id: string): Promise<SessionState> {
    const cuenta = await consultarDependencia(() =>
      this.users.findSessionState(id),
    );
    if (!cuenta) throw oauthInvalido();
    if (cuenta.role === 'admin') throw adminSinOAuth();
    if (!cuenta.is_active) throw cuentaInactiva();
    return cuenta;
  }

  /** Cuenta y sesión para vincular o confirmar; admin no puede (R37). */
  private async cuentaDeSesion(
    token: unknown,
  ): Promise<{ userId: string; tokenVersion: number; jti: string }> {
    if (token === undefined || token === '') {
      throw new UnauthorizedException(NO_AUTENTICADO);
    }
    if (typeof token !== 'string') {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    const { usuario, sesion, version } =
      await this.auth.validarSesionConVersion(token);
    if (usuario.role === 'admin') throw adminSinOAuth();
    return { userId: usuario.id, tokenVersion: version, jti: sesion.jti };
  }

  private async identidad(
    provider: OAuthProvider,
    configuracion: ConfigProveedor,
    code: string,
    verifier: string,
  ): Promise<IdentidadProveedor> {
    const definicion = PROVEEDORES[provider];
    let respuesta: unknown;
    try {
      respuesta = await this.http.enviarFormulario(definicion.token, {
        grant_type: 'authorization_code',
        code,
        redirect_uri: configuracion.redirectUri,
        client_id: configuracion.clientId,
        client_secret: configuracion.clientSecret,
        code_verifier: verifier,
      });
    } catch (error) {
      const status = error instanceof ErrorProveedor ? error.status : undefined;
      if (status !== undefined && status >= 400 && status < 500) {
        // Código vencido, ya usado o de otro verifier.
        this.logger.warn(
          `${definicion.nombre} rechazó el código de autorización (${status})`,
        );
        throw oauthInvalido();
      }
      throw this.caido(provider, 'el cambio de código', status);
    }

    const token = (respuesta as { access_token?: unknown } | null)
      ?.access_token;
    if (typeof token !== 'string' || token === '') {
      throw this.caido(provider, 'el cambio de código', undefined);
    }

    let datos: unknown;
    try {
      datos = await this.http.leerJson(definicion.identidad, token);
    } catch (error) {
      const status = error instanceof ErrorProveedor ? error.status : undefined;
      throw this.caido(provider, 'la lectura de la identidad', status);
    }
    // El token no sale de esta función ni se guarda (R18).
    const identidad = leerIdentidad(provider, datos);
    if (!identidad) throw this.caido(provider, 'la identidad', undefined);
    return identidad;
  }

  /** Solo el paso y el estado HTTP: nunca códigos, tokens ni cuerpos (R18). */
  private caido(
    provider: OAuthProvider,
    paso: string,
    status: number | undefined,
  ) {
    const { nombre } = PROVEEDORES[provider];
    this.logger.warn(
      `Falló ${paso} con ${nombre} (${status ?? 'sin respuesta válida'})`,
    );
    return proveedorCaido(nombre);
  }

  private configuracion(provider: OAuthProvider): ConfigProveedor {
    const configuracion = leerConfiguracion(this.config, provider);
    if (!configuracion) {
      throw proveedorNoConfigurado(PROVEEDORES[provider].nombre);
    }
    return configuracion;
  }

  /** Vuelve a guardar el pendiente con el tiempo que le quedaba. */
  private async devolverPendiente(
    clave: string,
    datos: PendienteOAuth,
  ): Promise<void> {
    const restante = Math.ceil((datos.vence - Date.now()) / 1000);
    if (restante <= 0) return;
    try {
      await this.estado.guardar(clave, datos, restante);
    } catch {
      this.logger.warn('No se pudo devolver el registro pendiente de OAuth');
    }
  }
}

type IdentidadVerificada = IdentidadProveedor & { email: string };

const esConflicto = (error: unknown): error is ConflictException =>
  error instanceof ConflictException;

/** El email o el método ya tienen cuenta: el pendiente no puede volver a servir. */
const esConflictoDeCuenta = (error: ConflictException) =>
  [EMAIL_EN_USO, IDENTIDAD_EN_OTRA_CUENTA].includes(error.message);

/** Los 409 de la base con el código que usa la web. */
function traducirConflicto(error: unknown, provider: OAuthProvider): unknown {
  if (!esConflicto(error)) return error;
  const { nombre } = PROVEEDORES[provider];
  switch (error.message) {
    case EMAIL_EN_USO:
      return emailExistente(nombre);
    case IDENTIDAD_EN_OTRA_CUENTA:
      return identidadEnOtraCuenta();
    case PROVEEDOR_YA_VINCULADO:
      return proveedorYaVinculado(nombre);
    default:
      return error;
  }
}
