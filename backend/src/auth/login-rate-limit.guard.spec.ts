import { HttpException, HttpStatus } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';
import type { LoginRateLimiterService } from './login-rate-limiter.service.js';

function preparar(resultado: { permitido: boolean; esperaSegundos: number }) {
  const consumir = vi.fn().mockResolvedValue(resultado);
  const config = {
    get: vi.fn((key: string) =>
      key === 'WEB_PROXY_SECRET' ? 'secreto-proxy' : undefined,
    ),
  } as unknown as ConfigService;
  const guard = new LoginRateLimitGuard(
    { consumir } as unknown as LoginRateLimiterService,
    config,
  );
  return { guard, consumir };
}

function crearContexto(body?: unknown) {
  const setHeader = vi.fn();
  const request = {
    headers: {
      'x-web-proxy-secret': 'secreto-proxy',
      'x-client-ip': '203.0.113.7',
    },
    socket: { remoteAddress: '10.0.0.1' },
    body,
  };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
  return { context, setHeader };
}

describe('LoginRateLimitGuard', () => {
  it('deja pasar y consume con la IP del visitante y el email', async () => {
    const { guard, consumir } = preparar({
      permitido: true,
      esperaSegundos: 0,
    });
    const { context, setHeader } = crearContexto({ email: 'ana@ejemplo.com' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(consumir).toHaveBeenCalledWith('203.0.113.7', 'ana@ejemplo.com');
    expect(setHeader).not.toHaveBeenCalled();
  });

  it.each([undefined, null])('tolera un body ausente (%j)', async (body) => {
    const { guard, consumir } = preparar({
      permitido: true,
      esperaSegundos: 0,
    });

    await guard.canActivate(crearContexto(body).context);

    expect(consumir).toHaveBeenCalledWith('203.0.113.7', undefined);
  });

  it('responde 429 con Retry-After y el mensaje acordado', async () => {
    const { guard } = preparar({ permitido: false, esperaSegundos: 17 });
    const { context, setHeader } = crearContexto({ email: 'ana@ejemplo.com' });

    const fallo = await guard.canActivate(context).catch((e: unknown) => e);

    expect(fallo).toBeInstanceOf(HttpException);
    expect((fallo as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect((fallo as HttpException).message).toBe(
      'Demasiados intentos. Inténtalo de nuevo en unos segundos.',
    );
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '17');
  });
});
