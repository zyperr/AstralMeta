import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

/**
 * Opciones de la cookie de sesión. Las usan la emisión y el borrado: el
 * navegador solo la borra si coinciden.
 */
export function opcionesCookieSesion(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.get<string>('NODE_ENV') === 'production',
    path: '/',
  };
}
