import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACEPTA_API_KEY } from './accepts-api-key.decorator.js';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';
import {
  COOKIE_SESION,
  NO_AUTENTICADO,
  SESION_INVALIDA,
} from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { RequestAutenticada } from './auth.types.js';
import { ES_PUBLICA } from './public.decorator.js';

/** Guard global: toda ruta exige sesión salvo que esté marcada con `@Public()`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly apiKey: AdminApiKeyGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    if (this.reflector.get(ES_PUBLICA, handler)) return true;

    const request = context.switchToHttp().getRequest<RequestAutenticada>();

    // Si llega la API key, decide solo ella: una inválida no cae en la cookie.
    if (
      this.reflector.get(ACEPTA_API_KEY, handler) &&
      request.headers['x-api-key'] !== undefined
    ) {
      this.apiKey.canActivate(context);
      request.autorizadaPorApiKey = true;
      return true;
    }

    const token = request.cookies?.[COOKIE_SESION];
    if (token === undefined || token === '') {
      throw new UnauthorizedException(NO_AUTENTICADO);
    }
    // cookie-parser convierte en objeto los valores con prefijo `j:`.
    if (typeof token !== 'string') {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    const { usuario, sesion } = await this.auth.validarSesion(token);
    request.user = usuario;
    request.sesion = sesion;
    return true;
  }
}
