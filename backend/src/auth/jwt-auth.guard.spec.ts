import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';
import { AdminOnly } from './admin-only.decorator.js';
import { AdminOrApiKey } from './admin-or-api-key.decorator.js';
import type { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Public } from './public.decorator.js';

class Rutas {
  @Public()
  publica() {}

  @AdminOnly()
  admin() {}

  @AdminOrApiKey()
  sync() {}

  privada() {}
}

const sesion = {
  usuario: { id: 'id', email: 'a@b.com', role: 'admin' as const },
  sesion: { jti: 'j', exp: 1 },
};

function preparar() {
  const validarSesion = vi.fn().mockResolvedValue(sesion);
  const config = {
    get: (key: string) => (key === 'ADMIN_API_KEY' ? 'clave' : undefined),
  } as unknown as ConfigService;
  const guard = new JwtAuthGuard(
    new Reflector(),
    { validarSesion } as unknown as AuthService,
    new AdminApiKeyGuard(config),
  );
  return { guard, validarSesion };
}

function contexto(
  ruta: keyof Rutas,
  {
    cookies,
    headers = {},
  }: { cookies?: unknown; headers?: Record<string, string> } = {},
) {
  const request: Record<string, unknown> = { cookies, headers };
  const context = {
    getHandler: () => Rutas.prototype[ruta],
    getClass: () => Rutas,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('JwtAuthGuard', () => {
  it('deja pasar una ruta pública sin mirar cookie ni API key', async () => {
    const { guard, validarSesion } = preparar();
    const { context } = contexto('publica', {
      cookies: { access_token: 'x' },
      headers: { 'x-api-key': 'mala' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(validarSesion).not.toHaveBeenCalled();
  });

  it('con sesión válida deja el usuario y la sesión en la petición', async () => {
    const { guard, validarSesion } = preparar();
    const { context, request } = contexto('privada', {
      cookies: { access_token: 'token' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(validarSesion).toHaveBeenCalledWith('token');
    expect(request.user).toEqual(sesion.usuario);
    expect(request.sesion).toEqual(sesion.sesion);
    expect(request.autorizadaPorApiKey).toBeUndefined();
  });

  it.each([undefined, {}, { access_token: '' }])(
    'sin cookie responde "No autenticado" (%j)',
    async (cookies) => {
      const { guard, validarSesion } = preparar();

      await expect(
        guard.canActivate(contexto('privada', { cookies }).context),
      ).rejects.toThrow(new UnauthorizedException('No autenticado'));
      expect(validarSesion).not.toHaveBeenCalled();
    },
  );

  it('rechaza la cookie que cookie-parser convirtió en objeto', async () => {
    const { guard, validarSesion } = preparar();
    const { context } = contexto('privada', {
      cookies: { access_token: { a: 1 } },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Sesión inválida o expirada'),
    );
    expect(validarSesion).not.toHaveBeenCalled();
  });

  it('con API key válida no usa la sesión', async () => {
    const { guard, validarSesion } = preparar();
    const { context, request } = contexto('sync', {
      headers: { 'x-api-key': 'clave' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.autorizadaPorApiKey).toBe(true);
    expect(validarSesion).not.toHaveBeenCalled();
  });

  it.each(['mala', ''])(
    'con la API key %j no prueba la cookie',
    async (clave) => {
      const { guard, validarSesion } = preparar();
      const { context, request } = contexto('sync', {
        cookies: { access_token: 'token' },
        headers: { 'x-api-key': clave },
      });

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(validarSesion).not.toHaveBeenCalled();
      expect(request.autorizadaPorApiKey).toBeUndefined();
    },
  );

  it('ignora x-api-key en una ruta que no la acepta', async () => {
    const { guard, validarSesion } = preparar();
    const { context, request } = contexto('privada', {
      cookies: { access_token: 'token' },
      headers: { 'x-api-key': 'clave' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(validarSesion).toHaveBeenCalledOnce();
    expect(request.autorizadaPorApiKey).toBeUndefined();
  });

  it('en una ruta de solo admin la API key no sustituye a la sesión', async () => {
    const { guard, validarSesion } = preparar();
    const { context, request } = contexto('admin', {
      headers: { 'x-api-key': 'clave' },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('No autenticado'),
    );
    expect(validarSesion).not.toHaveBeenCalled();
    expect(request.autorizadaPorApiKey).toBeUndefined();
  });

  it.each([
    new UnauthorizedException('Sesión inválida o expirada'),
    new ServiceUnavailableException('caído'),
  ])('propaga el fallo de la sesión (%s)', async (error) => {
    const { guard, validarSesion } = preparar();
    validarSesion.mockRejectedValue(error);
    const { context, request } = contexto('privada', {
      cookies: { access_token: 'token' },
    });

    await expect(guard.canActivate(context)).rejects.toBe(error);
    expect(request.user).toBeUndefined();
  });
});
