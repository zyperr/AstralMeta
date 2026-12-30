import "server-only";
import { apiUrl } from "../utils/api";
import { SESSION_COOKIE } from "../utils/session-cookie";

const TIMEOUT_MS = 10_000;

export interface PrivateRequest {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Llamada a la API que nunca se cachea, con la sesión si se pasa. Devuelve null si no hay respuesta. */
export async function privateFetch(
  path: string,
  { method, token, body, headers }: PrivateRequest,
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
    console.error(`No se pudo contactar la API: ${path}`);
    return null;
  }
}

export async function requestMe(token: string): Promise<{ status: number | null; body: unknown }> {
  const res = await privateFetch("auth/me", { method: "GET", token });
  const body: unknown = res?.status === 200 ? await res.json().catch(() => undefined) : undefined;
  return { status: res?.status ?? null, body };
}
