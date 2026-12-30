import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { EMAIL_NO_ENVIADO } from './email.constants.js';
import { EmailService, type ClienteEmail } from './email.service.js';

const mensaje = {
  to: 'jugador@example.com',
  subject: 'Tu código de AstralMeta',
  text: 'Tu código es 123456',
  html: '<p>Tu código es <strong>123456</strong></p>',
};

const config = (env: Record<string, string | undefined>) =>
  ({ get: (clave: string) => env[clave] }) as unknown as ConfigService;

function clienteFalso(
  respuesta: Awaited<ReturnType<ClienteEmail['emails']['send']>> = {
    data: { id: 'e1' },
    error: null,
    headers: null,
  },
) {
  const send = vi.fn().mockResolvedValue(respuesta);
  return { cliente: { emails: { send } } as unknown as ClienteEmail, send };
}

describe('EmailService con Resend', () => {
  it('envía con el remitente de EMAIL_FROM', async () => {
    const { cliente, send } = clienteFalso();
    const service = new EmailService(
      config({ EMAIL_FROM: 'AstralMeta <no-reply@astralmeta.gg>' }),
      cliente,
    );

    await service.enviar(mensaje);

    expect(send).toHaveBeenCalledWith({
      from: 'AstralMeta <no-reply@astralmeta.gg>',
      ...mensaje,
    });
  });

  it('responde 503 con el mensaje de R36 si Resend devuelve un error', async () => {
    const { cliente } = clienteFalso({
      data: null,
      error: { message: 'domain not verified', name: 'validation_error' },
    } as never);
    const service = new EmailService(
      config({ EMAIL_FROM: 'no-reply@astralmeta.gg' }),
      cliente,
    );

    const envio = service.enviar(mensaje);

    await expect(envio).rejects.toThrow(ServiceUnavailableException);
    await expect(envio).rejects.toThrow(EMAIL_NO_ENVIADO);
  });

  it('responde 503 si Resend no responde', async () => {
    const send = vi.fn().mockRejectedValue(new Error('ECONNRESET'));
    const service = new EmailService(
      config({ EMAIL_FROM: 'no-reply@astralmeta.gg' }),
      { emails: { send } } as unknown as ClienteEmail,
    );

    await expect(service.enviar(mensaje)).rejects.toThrow(EMAIL_NO_ENVIADO);
  });

  it('responde 503 si falta EMAIL_FROM, sin llamar a Resend', async () => {
    const { cliente, send } = clienteFalso();
    const service = new EmailService(config({}), cliente);

    await expect(service.enviar(mensaje)).rejects.toThrow(EMAIL_NO_ENVIADO);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('EmailService sin RESEND_API_KEY', () => {
  it('en desarrollo escribe el email en el log en lugar de enviarlo (R35)', async () => {
    const service = new EmailService(config({ NODE_ENV: 'development' }), null);
    const log = vi
      .spyOn(
        (service as unknown as { logger: { log: (m: string) => void } }).logger,
        'log',
      )
      .mockImplementation(() => undefined);

    await service.enviar(mensaje);

    expect(log).toHaveBeenCalledOnce();
    const escrito = log.mock.calls[0][0];
    expect(escrito).toContain('jugador@example.com');
    expect(escrito).toContain('Tu código de AstralMeta');
    expect(escrito).toContain('Tu código es 123456');
  });

  it('en producción responde 503 y no escribe el contenido en el log', async () => {
    const service = new EmailService(config({ NODE_ENV: 'production' }), null);
    const logger = (
      service as unknown as {
        logger: { log: (m: string) => void; error: (m: string) => void };
      }
    ).logger;
    const log = vi.spyOn(logger, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    await expect(service.enviar(mensaje)).rejects.toThrow(EMAIL_NO_ENVIADO);
    expect(log).not.toHaveBeenCalled();
    expect(error.mock.calls.flat().join(' ')).not.toContain('123456');
  });
});
