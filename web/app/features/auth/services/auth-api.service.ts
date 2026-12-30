import "server-only";
import { privateFetch, type PrivateRequest } from "../../../core/services/private-api.service";
import { parseSessionCookie } from "../../../core/utils/session-cookie";
import type { OAuthMode, OAuthProvider } from "../interfaces/auth.interface";
import { buildClientIpHeaders } from "../utils/client-ip";

function clientIpHeaders(requestHeaders: Headers) {
  return buildClientIpHeaders(requestHeaders, {
    secret: process.env.WEB_PROXY_SECRET,
    headerName: process.env.CLIENT_IP_HEADER,
  });
}

/** Respuesta de la API ya leída: estado (null sin respuesta), cuerpo, espera y sesión emitida. */
export interface ApiResult {
  status: number | null;
  body: unknown;
  retryAfter: string | null;
  session: { token: string; maxAge: number } | null;
}

async function call(path: string, request: PrivateRequest): Promise<ApiResult> {
  const res = await privateFetch(path, request);
  if (!res) return { status: null, body: undefined, retryAfter: null, session: null };
  return {
    status: res.status,
    body: (await res.json().catch(() => undefined)) as unknown,
    retryAfter: res.headers.get("retry-after"),
    session: parseSessionCookie(res.headers.getSetCookie()),
  };
}

/** Pedido público con la IP del visitante (límites por IP de la API). */
const publicPost = (path: string, body: unknown, requestHeaders: Headers) =>
  call(path, { method: "POST", body, headers: clientIpHeaders(requestHeaders) });

export function requestLogin(
  credentials: { email: string; password: string; recordar?: boolean },
  requestHeaders: Headers,
): Promise<ApiResult> {
  return publicPost("auth/login", credentials, requestHeaders);
}

/** Código de estado de POST auth/logout, o null sin respuesta. */
export async function requestLogout(token: string): Promise<number | null> {
  const res = await privateFetch("auth/logout", { method: "POST", token });
  return res?.status ?? null;
}

/** Paso 1 del registro: 202 siempre igual (R6). */
export const requestRegister = (
  datos: { email: string; username: string; password: string },
  requestHeaders: Headers,
) => publicPost("auth/register", datos, requestHeaders);

/** Paso 2: el código, la contraseña vigente de la cuenta pendiente (R7) y el nombre elegido. Abre sesión. */
export const requestVerifyEmail = (
  datos: { email: string; codigo: string; password: string; username: string },
  requestHeaders: Headers,
) => publicPost("auth/verify-email", datos, requestHeaders);

export const requestResendCode = (email: string, requestHeaders: Headers) =>
  publicPost("auth/verify-email/resend", { email }, requestHeaders);

export const requestUsernameAvailable = (username: string, requestHeaders: Headers) =>
  call(`auth/username-available?${new URLSearchParams({ u: username })}`, {
    method: "GET",
    headers: clientIpHeaders(requestHeaders),
  });

export const requestForgotPassword = (email: string, requestHeaders: Headers) =>
  publicPost("auth/password/forgot", { email }, requestHeaders);

export const requestResetPassword = (
  datos: { email: string; codigo: string; password: string },
  requestHeaders: Headers,
) => publicPost("auth/password/reset", datos, requestHeaders);

/** Elige el nombre tras el primer ingreso con un proveedor (R17). Abre sesión. */
export const requestOAuthComplete = (
  datos: { pendiente: string; username: string },
  requestHeaders: Headers,
) => publicPost("auth/oauth/complete", datos, requestHeaders);

/** Inicio del flujo con Google o Discord: la URL del proveedor y el vínculo. Con `token` para vincular. */
export async function requestOAuthStart(
  provider: OAuthProvider,
  modo: OAuthMode,
  token: string | null,
  requestHeaders: Headers,
): Promise<{ status: number | null; body: unknown }> {
  const res = await privateFetch(`auth/oauth/${provider}/start`, {
    method: "POST",
    body: { modo },
    token: token ?? undefined,
    headers: clientIpHeaders(requestHeaders),
  });
  return { status: res?.status ?? null, body: await res?.json().catch(() => undefined) };
}

/** Vuelta del proveedor: el resultado y, si inició sesión, la cookie que emitió la API. */
export async function requestOAuthCallback(
  provider: OAuthProvider,
  datos: { code: string; state: string; vinculo: string },
  requestHeaders: Headers,
) {
  const res = await privateFetch(`auth/oauth/${provider}/callback`, {
    method: "POST",
    body: datos,
    headers: clientIpHeaders(requestHeaders),
  });
  return {
    status: res?.status ?? null,
    body: (await res?.json().catch(() => undefined)) as unknown,
    session: res ? parseSessionCookie(res.headers.getSetCookie()) : null,
  };
}

// Cuenta (US-24, T6): todas con la sesión.

export const requestAccount = (token: string) => call("account", { method: "GET", token });

export const requestChangeUsername = (token: string, username: string) =>
  call("account/username", { method: "PATCH", token, body: { username } });

export const requestAccountPasswordCode = (token: string) =>
  call("account/password/codigo", { method: "POST", token });

export const requestConfirmIdentity = (token: string, password: string) =>
  call("account/confirm", { method: "POST", token, body: { password } });

export const requestChangePassword = (
  token: string,
  datos: { actual?: string; codigo?: string; nueva: string },
) => call("account/password", { method: "PUT", token, body: datos });

export const requestRemovePassword = (token: string) =>
  call("account/password", { method: "DELETE", token });

export const requestRemoveIdentity = (token: string, provider: OAuthProvider) =>
  call(`account/identities/${provider}`, { method: "DELETE", token });

export const requestDeleteAccount = (token: string, datos: { username: string; password?: string }) =>
  call("account/delete", { method: "POST", token, body: datos });

export const requestCancelDeletion = (token: string) =>
  call("account/delete/cancel", { method: "POST", token });
