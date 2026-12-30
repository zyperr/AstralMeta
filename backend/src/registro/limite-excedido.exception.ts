import { HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';

/** 429 que lleva la espera para el encabezado `Retry-After`. */
export class LimiteExcedidoException extends HttpException {
  constructor(
    mensaje: string,
    readonly esperaSegundos: number,
  ) {
    super(mensaje, HttpStatus.TOO_MANY_REQUESTS);
  }
}

/** Un 429 lleva `Retry-After` con la espera que calculó el límite. */
export async function conRetryAfter<T>(
  response: Response,
  operacion: () => Promise<T>,
): Promise<T> {
  try {
    return await operacion();
  } catch (error) {
    if (error instanceof LimiteExcedidoException) {
      response.setHeader('Retry-After', String(error.esperaSegundos));
    }
    throw error;
  }
}
