import "server-only";
import { apiUrl } from "../../../core/utils/api";
import { buildClientIpHeaders } from "../utils/client-ip";
import { SESSION_COOKIE, parseSessionCookie } from "../utils/session-cookie";

const TIMEOUT_MS = 10_000;

interface AuthRequest {
  method: "GET" | "POST";
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Única salida hacia auth/*: nunca cacheada. Devuelve null si no hay respuesta. */
async function authFetch(
  path: string,
  { method, token, body, headers }: AuthRequest,
): Promise<Response | null> {
  try {
    return await fetch(apiUrl(path), {
      method,
      headers: {
        ...headers,
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(token && { cookie: `${SESSION_COOKIE}=${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      // Seguir una redirección reenviaría las credenciales a otro destino.
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Sin el objeto de error: puede arrastrar datos de la petición.
    console.error(`No se pudo contactar la API de autenticación: ${path}`);
    return null;
  }
}

export async function requestLogin(
  credentials: { email: string; password: string },
  requestHeaders: Headers,
) {
  const res = await authFetch("auth/login", {
    method: "POST",
    body: credentials,
    headers: buildClientIpHeaders(requestHeaders, {
      secret: process.env.WEB_PROXY_SECRET,
      headerName: process.env.CLIENT_IP_HEADER,
    }),
  });
  return {
    status: res?.status ?? null,
    retryAfter: res?.headers.get("retry-after") ?? null,
    session: res ? parseSessionCookie(res.headers.getSetCookie()) : null,
  };
}

/** Código de estado de POST auth/logout, o null sin respuesta. */
export async function requestLogout(token: string): Promise<number | null> {
  const res = await authFetch("auth/logout", { method: "POST", token });
  return res?.status ?? null;
}

export async function requestMe(token: string): Promise<{ status: number | null; body: unknown }> {
  const res = await authFetch("auth/me", { method: "GET", token });
  const body: unknown = res?.status === 200 ? await res.json().catch(() => undefined) : undefined;
  return { status: res?.status ?? null, body };
}
