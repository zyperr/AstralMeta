import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminOnly } from './admin-only.decorator.js';
import { AdminOrApiKey } from './admin-or-api-key.decorator.js';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

class Rutas {
  libre() {}

  @AdminOnly()
  admin() {}

  @AdminOrApiKey()
  sync() {}

  @Roles('admin')
  soloSesion() {}

  @Public()
  @Roles('admin')
  publicaConRol() {}
}

@Roles('admin')
class RutasDeAdmin {
  heredada() {}

  @Roles('user')
  propia() {}
}

function contexto(
  clase: new () => object,
  ruta: string,
  request: Record<string, unknown> = {},
) {
  return {
    getHandler: () => (clase.prototype as Record<string, unknown>)[ruta],
    getClass: () => clase,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const prohibido = new ForbiddenException('No tienes permisos para esta acción');
const guard = new RolesGuard(new Reflector());
const admin = { user: { role: 'admin' } };
const comun = { user: { role: 'user' } };

describe('RolesGuard', () => {
  it('sin roles deja pasar', () => {
    expect(guard.canActivate(contexto(Rutas, 'libre'))).toBe(true);
  });

  it('deja pasar al rol pedido y rechaza a los demás', () => {
    expect(guard.canActivate(contexto(Rutas, 'admin', admin))).toBe(true);
    expect(() => guard.canActivate(contexto(Rutas, 'admin', comun))).toThrow(
      prohibido,
    );
    expect(() => guard.canActivate(contexto(Rutas, 'admin'))).toThrow(
      prohibido,
    );
  });

  it('acepta la API key solo en las rutas que la admiten', () => {
    const conClave = { autorizadaPorApiKey: true };

    expect(guard.canActivate(contexto(Rutas, 'sync', conClave))).toBe(true);
    expect(() =>
      guard.canActivate(contexto(Rutas, 'soloSesion', conClave)),
    ).toThrow(prohibido);
  });

  it('en una ruta de solo admin la API key no da permiso', () => {
    expect(() =>
      guard.canActivate(
        contexto(Rutas, 'admin', { autorizadaPorApiKey: true }),
      ),
    ).toThrow(prohibido);
  });

  it('en una ruta con API key la sesión sigue exigiendo el rol admin', () => {
    expect(guard.canActivate(contexto(Rutas, 'sync', admin))).toBe(true);
    expect(() => guard.canActivate(contexto(Rutas, 'sync', comun))).toThrow(
      prohibido,
    );
  });

  it('no se saltea por marcar la ruta como pública', () => {
    expect(() => guard.canActivate(contexto(Rutas, 'publicaConRol'))).toThrow(
      prohibido,
    );
  });

  it('lee los roles de la clase si el método no los tiene', () => {
    expect(() =>
      guard.canActivate(contexto(RutasDeAdmin, 'heredada', comun)),
    ).toThrow(prohibido);
    expect(guard.canActivate(contexto(RutasDeAdmin, 'propia', comun))).toBe(
      true,
    );
  });
});
