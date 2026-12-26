import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../users/user.constants.js';
import { ACEPTA_API_KEY } from './accepts-api-key.decorator.js';
import { SIN_PERMISOS } from './auth.constants.js';
import type { RequestAutenticada } from './auth.types.js';
import { ROLES } from './roles.decorator.js';

/**
 * Guard global, después de `JwtAuthGuard`. No mira `@Public()`: una ruta pública
 * que además pida un rol queda cerrada.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES,
      [context.getHandler(), context.getClass()],
    );
    if (!roles) return true;

    const { user, autorizadaPorApiKey } = context
      .switchToHttp()
      .getRequest<RequestAutenticada>();
    if (
      autorizadaPorApiKey &&
      this.reflector.get(ACEPTA_API_KEY, context.getHandler())
    ) {
      return true;
    }
    if (user && roles.includes(user.role)) return true;

    throw new ForbiddenException(SIN_PERMISOS);
  }
}
