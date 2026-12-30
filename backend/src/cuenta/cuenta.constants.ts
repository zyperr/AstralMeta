import { ForbiddenException } from '@nestjs/common';
import { fechaCorta } from '../users/utils/borrado.js';

/** Días entre cambios de nombre de usuario (R10). */
export const DIAS_ENTRE_CAMBIOS_DE_USERNAME = 30;

export const USERNAME_IGUAL = 'Ese ya es tu nombre de usuario.';
export const usernameBloqueado = (desde: Date) =>
  `Podés volver a cambiar el nombre de usuario a partir del ${fechaCorta(desde)}.`;

export const FALTA_CONTRASENA = 'Ingresá tu contraseña actual.';
export const FALTA_CODIGO = 'Ingresá el código que te enviamos por email.';
export const CONTRASENA_INCORRECTA = 'La contraseña es incorrecta.';
export const DEMASIADOS_INTENTOS_CONTRASENA =
  'Demasiados intentos con la contraseña. Probá de nuevo más tarde.';
export const YA_TIENE_CONTRASENA =
  'Tu cuenta ya tiene contraseña: cambiala con la actual.';

export const ULTIMO_METODO = 'No podés quitar tu único método de acceso.';
export const SIN_CONTRASENA = 'Tu cuenta no tiene contraseña.';
export const metodoNoVinculado = (nombre: string) =>
  `No tenés vinculado ${nombre}.`;
export const ADMIN_CONSERVA_CONTRASENA =
  'Las cuentas de administrador no pueden quitar su contraseña.';

export const ADMIN_NO_SE_BORRA =
  'Las cuentas de administrador no se pueden borrar desde la web.';
export const USERNAME_NO_COINCIDE = 'El nombre de usuario no coincide.';
export const BORRADO_YA_PROGRAMADO =
  'Tu cuenta ya tiene el borrado programado.';
export const SIN_BORRADO = 'Tu cuenta no tiene un borrado programado.';

/** Cuenta sin contraseña que no volvió a ingresar con su proveedor (R29). */
export const reautenticacionRequerida = () =>
  new ForbiddenException({
    message:
      'Volvé a ingresar con Google o Discord para confirmar que sos vos.',
    codigo: 'reautenticacion_requerida',
  });

export const CONFIRMAR_CON_PROVEEDOR =
  'Tu cuenta no tiene contraseña: confirmá con Google o Discord.';
