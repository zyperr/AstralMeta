import "server-only";
import { privateFetch } from "../../../core/services/private-api.service";
import { parseSessionCookie } from "../../../core/utils/session-cookie";
import { buildClientIpHeaders } from "../utils/client-ip";

export async function requestLogin(
  credentials: { email: string; password: string },
  requestHeaders: Headers,
) {
  const res = await privateFetch("auth/login", {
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
  const res = await privateFetch("auth/logout", { method: "POST", token });
  return res?.status ?? null;
}
