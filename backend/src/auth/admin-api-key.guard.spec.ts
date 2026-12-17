import { Logger, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';

function crearGuard(env: Record<string, string | undefined>) {
  const config = {
    get: vi.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new AdminApiKeyGuard(config);
}

function crearContexto(headers: Record<string, string | string[] | undefined>) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('AdminApiKeyGuard', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deja pasar con la key correcta', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta' });

    expect(guard.canActivate(crearContexto({ 'x-api-key': 'clave-secreta' }))).toBe(
      true,
    );
  });

  it('ignora espacios al final de la key configurada', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta \n' });

    expect(guard.canActivate(crearContexto({ 'x-api-key': 'clave-secreta' }))).toBe(
      true,
    );
  });

  it('rechaza una key incorrecta del mismo largo', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta' });

    expect(() =>
      guard.canActivate(crearContexto({ 'x-api-key': 'clave-secretX' })),
    ).toThrow(new UnauthorizedException('API key de administración inválida'));
  });

  it('rechaza una key de otro largo sin lanzar RangeError', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta' });

    const intento = () =>
      guard.canActivate(crearContexto({ 'x-api-key': 'corta' }));

    expect(intento).toThrow(UnauthorizedException);
    expect(intento).not.toThrow(RangeError);
  });

  it('rechaza si no llega el header', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta' });

    expect(() => guard.canActivate(crearContexto({}))).toThrow(
      new UnauthorizedException(
        'Falta la API key de administración (header x-api-key)',
      ),
    );
  });

  it('rechaza si el header llega repetido (array)', () => {
    const guard = crearGuard({ ADMIN_API_KEY: 'clave-secreta' });

    expect(() =>
      guard.canActivate(
        crearContexto({ 'x-api-key': ['clave-secreta', 'clave-secreta'] }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it.each([undefined, '', '   '])(
    'rechaza todo si ADMIN_API_KEY no está configurada (%j)',
    (valor) => {
      const guard = crearGuard({ ADMIN_API_KEY: valor });

      for (const headers of [
        { 'x-api-key': 'cualquiera' },
        { 'x-api-key': '' },
        {},
      ]) {
        expect(() => guard.canActivate(crearContexto(headers))).toThrow(
          new UnauthorizedException(
            'El backend no tiene configurada ADMIN_API_KEY: los endpoints de administración están deshabilitados',
          ),
        );
      }
      expect(warn).toHaveBeenCalled();
    },
  );
});
