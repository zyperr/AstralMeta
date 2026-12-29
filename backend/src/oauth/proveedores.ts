import type { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import type { OAuthProvider } from '../users/user.constants.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';

export type DefinicionProveedor = {
  /** Nombre para los mensajes. */
  nombre: string;
  autorizacion: string;
  token: string;
  identidad: string;
  /** Lo mínimo para identificar a la persona y su email (R12). */
  scope: string;
};

export const PROVEEDORES: Record<OAuthProvider, DefinicionProveedor> = {
  google: {
    nombre: 'Google',
    autorizacion: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    identidad: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email',
  },
  discord: {
    nombre: 'Discord',
    autorizacion: 'https://discord.com/oauth2/authorize',
    token: 'https://discord.com/api/oauth2/token',
    identidad: 'https://discord.com/api/users/@me',
    scope: 'identify email',
  },
};

export type ConfigProveedor = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

/**
 * Credenciales del proveedor y URI de retorno (la del route handler de Next).
 * `null` si falta algo: el ingreso con ese proveedor no está disponible.
 */
export function leerConfiguracion(
  config: ConfigService,
  provider: OAuthProvider,
): ConfigProveedor | null {
  const prefijo = provider.toUpperCase();
  const clientId = config.get<string>(`${prefijo}_CLIENT_ID`)?.trim();
  const clientSecret = config.get<string>(`${prefijo}_CLIENT_SECRET`)?.trim();
  const base = config
    .get<string>('OAUTH_REDIRECT_BASE_URL')
    ?.trim()
    .replace(/\/+$/, '');
  if (!clientId || !clientSecret || !base) return null;
  try {
    const { protocol } = new URL(base);
    if (protocol !== 'http:' && protocol !== 'https:') return null;
  } catch {
    return null;
  }
  return {
    clientId,
    clientSecret,
    redirectUri: `${base}/api/auth/oauth/${provider}/callback`,
  };
}

/** Lo único que se usa de la respuesta del proveedor (R13). */
export type IdentidadProveedor = {
  /** `sub` de Google o `id` de Discord. */
  id: string;
  /** Normalizado; `null` si falta o no es un email. */
  email: string | null;
  /** El proveedor confirma el email (R14). */
  verificado: boolean;
};

const LARGO_MAXIMO_ID = 255;
const LARGO_MAXIMO_EMAIL = 254;

/** Lee la identidad; `null` si la respuesta no tiene la forma esperada. */
export function leerIdentidad(
  provider: OAuthProvider,
  datos: unknown,
): IdentidadProveedor | null {
  if (typeof datos !== 'object' || datos === null) return null;
  const campos = datos as Record<string, unknown>;

  const id = provider === 'google' ? campos.sub : campos.id;
  if (typeof id !== 'string' || id === '' || id.length > LARGO_MAXIMO_ID) {
    return null;
  }

  const crudo =
    typeof campos.email === 'string' ? normalizeEmail(campos.email) : '';
  const email =
    crudo.length <= LARGO_MAXIMO_EMAIL && isEmail(crudo) ? crudo : null;
  // Google puede informar `email_verified` como booleano o como texto.
  const marcado =
    provider === 'google'
      ? campos.email_verified === true || campos.email_verified === 'true'
      : campos.verified === true;

  return { id, email, verificado: marcado && email !== null };
}
