import type { Logger } from '@nestjs/common';
import type { EmailService, MensajeEmail } from '../email/email.service.js';
import type {
  LimiteSimpleService,
  ReglaLimite,
} from './limite-simple.service.js';

/**
 * Envío de emails con cupo de límite (R4, R36), compartido por el registro y la
 * cuenta (T6).
 */

/** Devuelve un uso reservado. Nunca falla: sin Redis el cupo vence solo. */
export async function devolverCupo(
  limites: LimiteSimpleService,
  logger: Logger,
  cupo: ReglaLimite[],
): Promise<void> {
  try {
    await limites.liberar(cupo);
  } catch {
    logger.warn('No se pudo devolver el cupo de envío de códigos');
  }
}

/** Si el trabajo falla (base caída, 409), el email no sale: devuelve el cupo. */
export async function conCupo<T>(
  limites: LimiteSimpleService,
  logger: Logger,
  cupo: ReglaLimite[],
  trabajo: () => Promise<T>,
): Promise<T> {
  try {
    return await trabajo();
  } catch (error) {
    await devolverCupo(limites, logger, cupo);
    throw error;
  }
}

/**
 * Envía sin esperar a Resend (R36): la respuesta no depende del envío. Si
 * falla, se registra sin el email ni el código y, con `cupo`, se devuelve el
 * cupo de envío. Nunca deja un rechazo sin manejar.
 */
export function enviarEnSegundoPlano(
  email: EmailService,
  logger: Logger,
  mensaje: MensajeEmail,
  descripcion: string,
  cupo?: { limites: LimiteSimpleService; reglas: ReglaLimite[] },
): void {
  void (async () => {
    try {
      await email.enviar(mensaje);
    } catch {
      logger.warn(`No se pudo enviar el email ${descripcion}`);
      if (cupo) await devolverCupo(cupo.limites, logger, cupo.reglas);
    }
  })();
}
