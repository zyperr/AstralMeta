import {
  HttpException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { errorCode } from '../users/utils/error-code.js';
import { SERVICIO_NO_DISPONIBLE } from './auth.constants.js';

const ESPERA_MAXIMA_MS = 5000;
const logger = new Logger('Autenticacion');

/**
 * Consulta a PostgreSQL o Redis desde la autenticación. Cualquier fallo, o una
 * espera excesiva (el pool de pg no limita la conexión), es un 503: nunca se
 * toma como credencial inválida ni se deja pasar. Una respuesta HTTP ya
 * decidida dentro de la operación (un 409, un 400) se entrega tal cual.
 */
export async function consultarDependencia<T>(
  operacion: () => Promise<T>,
): Promise<T> {
  let temporizador: NodeJS.Timeout | undefined;
  const agotado = new Promise<never>((_, reject) => {
    temporizador = setTimeout(
      () => reject(new Error('Tiempo de espera agotado')),
      ESPERA_MAXIMA_MS,
    );
  });
  try {
    return await Promise.race([operacion(), agotado]);
  } catch (error) {
    if (error instanceof HttpException) throw error;
    // Solo el código: el error original puede incluir datos de conexión.
    logger.warn(
      `Falló una consulta de autenticación (${errorCode(error) ?? 'sin código'})`,
    );
    throw new ServiceUnavailableException(SERVICIO_NO_DISPONIBLE);
  } finally {
    clearTimeout(temporizador);
  }
}
