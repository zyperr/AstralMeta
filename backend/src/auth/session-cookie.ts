import type { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import { COOKIE_SESION } from './auth.constants.js';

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

/** Emite la cookie con la misma duración que el token. */
export function emitirCookieSesion(
  response: Response,
  config: ConfigService,
  token: string,
  segundos: number,
): void {
  response.cookie(COOKIE_SESION, token, {
    ...opcionesCookieSesion(config),
    maxAge: segundos * 1000,
  });
}
