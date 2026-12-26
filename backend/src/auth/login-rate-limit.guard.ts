import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { obtenerIpCliente, type RequestConIp } from './client-ip.js';
import { LoginRateLimiterService } from './login-rate-limiter.service.js';

type RequestDeLogin = RequestConIp & { body?: { email?: unknown } | null };
type RespuestaConHeaders = {
  setHeader(nombre: string, valor: string): unknown;
};

/** Corta el exceso de intentos de login antes de comparar contraseñas. */
@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  constructor(
    private readonly limitador: LoginRateLimiterService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestDeLogin>();
    const ip = obtenerIpCliente(
      request,
      this.config.get<string>('WEB_PROXY_SECRET'),
    );

    const { permitido, esperaSegundos } = await this.limitador.consumir(
      ip,
      request.body?.email,
    );
    if (permitido) return true;

    http
      .getResponse<RespuestaConHeaders>()
      .setHeader('Retry-After', String(esperaSegundos));
    throw new HttpException(
      'Demasiados intentos. Inténtalo de nuevo en unos segundos.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
