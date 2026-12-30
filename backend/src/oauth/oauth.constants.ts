import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

/** Segundos que viven el `state` y el `code_verifier` (R15). */
export const DURACION_ESTADO_SEGUNDOS = 10 * 60;
/** Segundos que vale confirmar la identidad de una sesión (R27, R29). */
export const DURACION_REAUTENTICACION_SEGUNDOS = 10 * 60;
/** Segundos para elegir el nombre de usuario tras el primer ingreso (R17). */
export const DURACION_PENDIENTE_SEGUNDOS = 15 * 60;

export const OAUTH_INVALIDO =
  'El ingreso con el proveedor venció o no es válido. Probá de nuevo.';
export const ADMIN_SIN_OAUTH =
  'Las cuentas de administrador ingresan solo con email y contraseña.';
export const CUENTA_INACTIVA = 'Esta cuenta está desactivada.';
export const IDENTIDAD_EN_OTRA_CUENTA_MENSAJE =
  'Ese método ya está vinculado a otra cuenta.';

// Cuerpo `{ message, codigo }`: la web decide qué mostrar por el código.

/** State vencido, ya usado, de otro navegador o de otro proveedor (R15). */
export const oauthInvalido = () =>
  new BadRequestException({
    message: OAUTH_INVALIDO,
    codigo: 'oauth_invalido',
  });

export const emailNoVerificadoProveedor = (nombre: string) =>
  new BadRequestException({
    message: `Tu email no está verificado en ${nombre}. Verificalo ahí y probá de nuevo.`,
    codigo: 'email_no_verificado_proveedor',
  });

export const adminSinOAuth = () =>
  new ForbiddenException({
    message: ADMIN_SIN_OAUTH,
    codigo: 'admin_sin_oauth',
  });

export const cuentaInactiva = () =>
  new ForbiddenException({
    message: CUENTA_INACTIVA,
    codigo: 'cuenta_inactiva',
  });

export const identidadEnOtraCuenta = () =>
  new ConflictException({
    message: IDENTIDAD_EN_OTRA_CUENTA_MENSAJE,
    codigo: 'identidad_en_otra_cuenta',
  });

export const proveedorYaVinculado = (nombre: string) =>
  new ConflictException({
    message: `Tu cuenta ya tiene vinculada otra cuenta de ${nombre}.`,
    codigo: 'proveedor_ya_vinculado',
  });

/** `confirmar` con una cuenta del proveedor que no es de quien tiene la sesión. */
export const reautenticacionInvalida = (nombre: string) =>
  new ForbiddenException({
    message: `Esa cuenta de ${nombre} no está vinculada a tu cuenta.`,
    codigo: 'reautenticacion_invalida',
  });

/** R17: nunca se une sola a una cuenta existente. */
export const emailExistente = (nombre: string) =>
  new ConflictException({
    message: `Ya existe una cuenta con ese email. Ingresá y vinculá ${nombre} desde tu cuenta.`,
    codigo: 'email_existente',
  });

export const proveedorNoConfigurado = (nombre: string) =>
  new ServiceUnavailableException({
    message: `El ingreso con ${nombre} no está disponible.`,
    codigo: 'proveedor_no_disponible',
  });

export const proveedorCaido = (nombre: string) =>
  new ServiceUnavailableException({
    message: `No pudimos comunicarnos con ${nombre}. Probá de nuevo en unos minutos.`,
    codigo: 'proveedor_no_disponible',
  });

/** Vincular o quitar métodos sin una confirmación reciente de esta sesión (B-004). */
export const confirmacionRequerida = () =>
  new ForbiddenException({
    message: 'Confirmá que sos vos para hacer este cambio.',
    codigo: 'reautenticacion_requerida',
  });
