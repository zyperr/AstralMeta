import type { OAuthMode, OAuthProvider } from "../interfaces/auth.interface";

export const OAUTH_PROVIDERS = ["google", "discord"] as const satisfies readonly OAuthProvider[];
export const OAUTH_MODES = ["ingresar", "vincular", "confirmar"] as const satisfies readonly OAuthMode[];

/** Ata el flujo al navegador que lo empezó (evita el login CSRF). La API guarda solo su hash. */
export const VINCULO_COOKIE = "oauth_vinculo";
/** Registro pendiente de elegir nombre tras el primer ingreso con un proveedor. */
export const PENDIENTE_COOKIE = "oauth_pendiente";
const VINCULO_PATH = "/api/auth/oauth";
const VINCULO_MAX_AGE = 600;
const PENDIENTE_MAX_AGE = 900;

/** Inicio de la URL de autorización de cada proveedor: la API no puede mandar a otro sitio. */
const AUTHORIZE_URLS: Record<OAuthProvider, string> = {
  google: "https://accounts.google.com/o/oauth2/v2/auth?",
  discord: "https://discord.com/oauth2/authorize?",
};

/** Valores aleatorios de la API (32 bytes en base64url): van en cookies sin codificar. */
const RANDOM_VALUE = /^[A-Za-z0-9_-]{43}$/;
const ERROR_CODE = /^[a-z_]{1,40}$/;
export const MAX_CODE_LENGTH = 2048;
export const MAX_STATE_LENGTH = 128;

export function isOAuthProvider(value: string): value is OAuthProvider {
  return (OAUTH_PROVIDERS as readonly string[]).includes(value);
}

export function isOAuthMode(value: string): value is OAuthMode {
  return (OAUTH_MODES as readonly string[]).includes(value);
}

export function isRandomValue(value: unknown): value is string {
  return typeof value === "string" && RANDOM_VALUE.test(value);
}

export function isAuthorizeUrl(provider: OAuthProvider, url: unknown): url is string {
  return typeof url === "string" && url.startsWith(AUTHORIZE_URLS[provider]);
}

export interface CookieSpec {
  name: string;
  value: string;
  path: string;
  maxAge: number;
  httpOnly: boolean;
  sameSite: "strict" | "lax";
  secure: boolean;
}

/** Header Set-Cookie. Los valores ya vienen validados: sin `;`, espacios ni comas. */
export function serializeCookie({ name, value, path, maxAge, httpOnly, sameSite, secure }: CookieSpec) {
  return [
    `${name}=${value}`,
    `Path=${path}`,
    `Max-Age=${maxAge}`,
    httpOnly && "HttpOnly",
    `SameSite=${sameSite === "strict" ? "Strict" : "Lax"}`,
    secure && "Secure",
  ]
    .filter(Boolean)
    .join("; ");
}

// Lax: el navegador la manda al volver del proveedor (navegación entre sitios).
function laxCookie(name: string, value: string, path: string, maxAge: number): CookieSpec {
  return {
    name,
    value,
    path,
    maxAge,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  };
}

export const vinculoCookie = (value: string) =>
  laxCookie(VINCULO_COOKIE, value, VINCULO_PATH, VINCULO_MAX_AGE);
export const clearedVinculoCookie = () => laxCookie(VINCULO_COOKIE, "", VINCULO_PATH, 0);
export const pendienteCookie = (value: string) =>
  laxCookie(PENDIENTE_COOKIE, value, "/", PENDIENTE_MAX_AGE);

/** Valor de una cookie del pedido, o null. */
export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator !== -1 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return null;
}

/**
 * Código para `/ingresar?error=`: el de la API si tiene forma de código; si no, según el estado.
 * La página de ingreso (T7) traduce el código a un mensaje.
 */
export function oauthErrorCode(status: number | null, body: unknown): string {
  const codigo = (body as { codigo?: unknown } | null | undefined)?.codigo;
  if (typeof codigo === "string" && ERROR_CODE.test(codigo)) return codigo;
  if (status === 429) return "demasiados_intentos";
  if (status !== null && status >= 400 && status < 500) return "oauth_invalido";
  return "no_disponible";
}

/** Con el proveedor, la página nombra a Google o Discord en el mensaje (R17). */
export const loginErrorPath = (codigo: string, provider?: OAuthProvider) =>
  `/ingresar?error=${codigo}${provider ? `&proveedor=${provider}` : ""}`;

/** Redirección dentro del mismo sitio o al proveedor; nunca se guarda en caché. */
export function redirectResponse(location: string, cookies: CookieSpec[] = []) {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const cookie of cookies) headers.append("set-cookie", serializeCookie(cookie));
  return new Response(null, { status: 302, headers });
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Página mínima que navega a `path` del lado del cliente. Tras volver del proveedor la navegación es
 * entre sitios y una redirección 302 no llevaría la cookie de sesión (SameSite=Strict); la navegación
 * que inicia esta página sí. `no-referrer`: la URL actual tiene el código del proveedor.
 */
export function continuePage(path: string, cookies: CookieSpec[]) {
  const url = escapeHtml(path);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${url}"><title>AstralMeta</title></head><body><p><a href="${url}">Continuar</a></p></body></html>`;
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
  });
  for (const cookie of cookies) headers.append("set-cookie", serializeCookie(cookie));
  return new Response(html, { status: 200, headers });
}
