import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Resend } from 'resend';
import { CLIENTE_EMAIL, EMAIL_NO_ENVIADO } from './email.constants.js';

export type ClienteEmail = Pick<Resend, 'emails'>;

export type MensajeEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

/**
 * Envía emails con Resend. Sin RESEND_API_KEY, fuera de producción escribe el
 * email en el log (R35); en producción responde 503.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly config: ConfigService,
    @Inject(CLIENTE_EMAIL) private readonly cliente: ClienteEmail | null,
  ) {}

  async enviar(mensaje: MensajeEmail): Promise<void> {
    if (!this.cliente) return this.sinCliente(mensaje);

    const from = this.config.get<string>('EMAIL_FROM')?.trim();
    if (!from) {
      this.logger.error('Falta EMAIL_FROM: no se pueden enviar emails');
      throw new ServiceUnavailableException(EMAIL_NO_ENVIADO);
    }

    let error: { message: string } | null;
    try {
      ({ error } = await this.cliente.emails.send({ from, ...mensaje }));
    } catch (causa) {
      error = {
        message: causa instanceof Error ? causa.message : 'desconocido',
      };
    }
    if (error) {
      // Sin destinatario ni contenido: el contenido puede llevar un código.
      this.logger.error(`Resend no envió el email: ${error.message}`);
      throw new ServiceUnavailableException(EMAIL_NO_ENVIADO);
    }
  }

  private sinCliente(mensaje: MensajeEmail): void {
    if (this.config.get<string>('NODE_ENV') === 'production') {
      this.logger.error('Falta RESEND_API_KEY: no se pueden enviar emails');
      throw new ServiceUnavailableException(EMAIL_NO_ENVIADO);
    }
    this.logger.log(
      `Email (modo log, sin RESEND_API_KEY)\nPara: ${mensaje.to}\nAsunto: ${mensaje.subject}\n\n${mensaje.text}`,
    );
  }
}
