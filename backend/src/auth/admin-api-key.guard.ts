import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type RequestConHeaders = {
  headers: Record<string, string | string[] | undefined>;
};

/**
 * Protege los endpoints de administración (escritura) con una API key
 * enviada en el header `x-api-key` y comparada con `ADMIN_API_KEY`.
 * Falla cerrado: si la variable no está configurada, nunca deja pasar.
 */
@Injectable()
export class AdminApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(AdminApiKeyGuard.name);

  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestConHeaders>();
    const header = request.headers['x-api-key'];

    const esperada = this.config.get<string>('ADMIN_API_KEY')?.trim();
    if (!esperada) {
      this.logger.warn(
        'Falta ADMIN_API_KEY en el entorno: se rechazan todas las peticiones a los endpoints de administración.',
      );
      throw new UnauthorizedException(
        'El backend no tiene configurada ADMIN_API_KEY: los endpoints de administración están deshabilitados',
      );
    }

    const recibida = Array.isArray(header) ? undefined : header;
    if (recibida === undefined || recibida === '') {
      throw new UnauthorizedException(
        'Falta la API key de administración (header x-api-key)',
      );
    }

    const a = Buffer.from(recibida, 'utf8');
    const b = Buffer.from(esperada, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('API key de administración inválida');
    }

    return true;
  }
}
