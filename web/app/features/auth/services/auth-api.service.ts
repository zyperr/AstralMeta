import "server-only";
import { privateFetch } from "../../../core/services/private-api.service";
import { parseSessionCookie } from "../../../core/utils/session-cookie";
import type { OAuthMode, OAuthProvider } from "../interfaces/auth.interface";
import { buildClientIpHeaders } from "../utils/client-ip";

function clientIpHeaders(requestHeaders: Headers) {
  return buildClientIpHeaders(requestHeaders, {
    secret: process.env.WEB_PROXY_SECRET,
    headerName: process.env.CLIENT_IP_HEADER,
  });
}

export async function requestLogin(
  credentials: { email: string; password: string },
  requestHeaders: Headers,
) {
  const res = await privateFetch("auth/login", {
    method: "POST",
    body: credentials,
    headers: clientIpHeaders(requestHeaders),
  });
  return {
    status: res?.status ?? null,
    retryAfter: res?.headers.get("retry-after") ?? null,
    session: res ? parseSessionCookie(res.headers.getSetCookie()) : null,
  };
}

/** Código de estado de POST auth/logout, o null sin respuesta. */
export async function requestLogout(token: string): Promise<number | null> {
  const res = await privateFetch("auth/logout", { method: "POST", token });
  return res?.status ?? null;
}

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
