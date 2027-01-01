import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { LimiteExcedidoException } from '../registro/limite-excedido.exception.js';

/** Claves de Redis (US-16). El código no es secreto: va a estar en una firma pública. */
export const claveVinculo = (userId: string) => `enka:vinculo:${userId}`;
export const claveShowcase = (uid: string) => `enka:showcase:${uid}`;
export const claveConflictos = (userId: string) => `enka:conflictos:${userId}`;
export const CLAVE_PAUSA = 'enka:pausa';

/** El código pendiente dura 24 horas (R4). */
export const VIGENCIA_CODIGO_SEGUNDOS = 24 * 60 * 60;
/** La respuesta de Enka que sirve para resolver conflictos dura 30 minutos (R34). */
export const VIGENCIA_CONFLICTOS_SEGUNDOS = 30 * 60;

export const CARACTERES_CODIGO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const PREFIJO_CODIGO = 'AM-';
export const LARGO_CODIGO = 6;

export const MENSAJES = {
  uidInvalido: 'El UID debe tener 9 dígitos y no puede empezar con 0.',
  cuentaYaVinculada:
    'Ya tenés un UID vinculado. Desvinculalo antes de vincular otro.',
  sinCodigo:
    'No tenés un código pendiente o venció. Ingresá tu UID para pedir uno nuevo.',
  codigoNoVisible:
    'Todavía no vemos el código en tu firma del juego. El cambio puede tardar unos minutos: probá de nuevo más tarde.',
  uidNoEncontrado:
    'No encontramos ese UID en Enka o no muestra personajes públicos.',
  enkaNoDisponible:
    'Enka no está disponible por ahora. No se cambió nada: probá de nuevo más tarde.',
  consultaEnCurso:
    'Ya se consultó o se está consultando este UID. Esperá un momento antes de reintentar.',
  demasiadosVinculos: 'Pediste demasiados códigos. Probá de nuevo más tarde.',
  cuentaNoVinculada: 'No tenés un UID vinculado.',
  cuentaCambio:
    'Tu UID vinculado cambió mientras sincronizábamos. No se guardó nada: probá de nuevo.',
  conflictoVencido:
    'Esa comparación venció o ya no corresponde. Sincronizá de nuevo para verla.',
  personajeNoEncontrado: 'No tenés ese personaje guardado.',
  personajeDesconocido: 'Ese personaje todavía no está en el catálogo.',
  personajeCambiado:
    'Este personaje cambió desde que lo abriste. No se guardó nada: recargá para ver la versión nueva.',
} as const;

export const cuentaYaVinculada = () =>
  new ConflictException({
    message: MENSAJES.cuentaYaVinculada,
    codigo: 'cuenta_ya_vinculada',
  });
export const cuentaNoVinculada = () =>
  new ConflictException({
    message: MENSAJES.cuentaNoVinculada,
    codigo: 'cuenta_no_vinculada',
  });
export const cuentaCambio = () =>
  new ConflictException({
    message: MENSAJES.cuentaCambio,
    codigo: 'cuenta_cambio',
  });
export const sinCodigo = () =>
  new ConflictException({ message: MENSAJES.sinCodigo, codigo: 'sin_codigo' });
export const conflictoVencido = () =>
  new ConflictException({
    message: MENSAJES.conflictoVencido,
    codigo: 'conflicto_vencido',
  });
export const uidNoEncontrado = () =>
  new NotFoundException({
    message: MENSAJES.uidNoEncontrado,
    codigo: 'uid_no_encontrado',
  });
export const personajeNoEncontrado = () =>
  new NotFoundException(MENSAJES.personajeNoEncontrado);

/** 404: el personaje no está en el catálogo, así que no se puede validar la carga manual. */
export const personajeDesconocido = () =>
  new NotFoundException({
    message: MENSAJES.personajeDesconocido,
    codigo: 'personaje_desconocido',
  });

/**
 * 409: el personaje guardado ya no es la versión que abrió el editor (otra pestaña o una
 * sincronización). No se escribe nada para no pisar ese cambio.
 */
export const personajeCambiado = () =>
  new ConflictException({
    message: MENSAJES.personajeCambiado,
    codigo: 'personaje_cambiado',
  });

/** 400: la carga manual rompe reglas del juego. Lleva todos los problemas juntos (R30). */
export const buildInvalida = (errores: { campo: string; mensaje: string }[]) =>
  new BadRequestException({
    message: errores.map((e) => e.mensaje),
    codigo: 'build_invalida',
    errores,
  });

/** 409: el código todavía no aparece en la firma. `Retry-After` dice cuándo reintentar. */
export class CodigoNoVisibleException extends ConflictException {
  constructor(readonly esperaSegundos: number) {
    super({ message: MENSAJES.codigoNoVisible, codigo: 'codigo_no_visible' });
  }
}

/** 503: Enka falló, está en mantenimiento o pidió frenar. Nunca cambió datos (R14). */
export class EnkaNoDisponibleException extends HttpException {
  constructor(readonly esperaSegundos?: number) {
    super(
      { message: MENSAJES.enkaNoDisponible, codigo: 'enka_no_disponible' },
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }
}

/** Agrega `Retry-After` a los errores de este módulo que traen una espera. */
export async function conEspera<T>(
  response: Response,
  operacion: () => Promise<T>,
): Promise<T> {
  try {
    return await operacion();
  } catch (error) {
    const espera =
      error instanceof LimiteExcedidoException ||
      error instanceof CodigoNoVisibleException ||
      error instanceof EnkaNoDisponibleException
        ? error.esperaSegundos
        : undefined;
    if (espera !== undefined) {
      response.setHeader('Retry-After', String(Math.max(1, Math.ceil(espera))));
    }
    throw error;
  }
}
