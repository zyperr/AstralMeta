import { SESSION_COOKIE, isTokenShape } from "../../../../../core/utils/session-cookie";
import type { OAuthStartApi } from "../../../../../features/auth/interfaces/auth.interface";
import { requestOAuthStart } from "../../../../../features/auth/services/auth-api.service";
import {
  isAuthorizeUrl,
  isOAuthMode,
  isOAuthProvider,
  isRandomValue,
  loginErrorPath,
  oauthErrorCode,
  readCookie,
  redirectResponse,
  vinculoCookie,
} from "../../../../../features/auth/utils/oauth";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

/**
 * Empieza el ingreso, el registro o el vínculo con Google o Discord (US-24, R12-R15, R26).
 * `?modo=vincular` y `?modo=confirmar` (volver a ingresar antes de borrar la cuenta, T6) exigen la sesión. Pone la cookie de vínculo (Lax, 10 min) y redirige al proveedor.
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { provider } = await params;
  if (!isOAuthProvider(provider)) return new Response(null, { status: 404 });

  const modo = new URL(request.url).searchParams.get("modo") ?? "ingresar";
  if (!isOAuthMode(modo)) return redirectResponse(loginErrorPath("oauth_invalido", provider));

  const conSesion = modo === "vincular" || modo === "confirmar";
  let token: string | null = null;
  if (conSesion) {
    const cookie = readCookie(request, SESSION_COOKIE);
    if (!cookie || !isTokenShape(cookie)) return redirectResponse("/ingresar");
    token = cookie;
  }

  const { status, body } = await requestOAuthStart(provider, modo, token, request.headers);
  if (status === 401 && conSesion) return redirectResponse("/ingresar");
  if (status !== 200) {
    const codigo = oauthErrorCode(status, body);
    // Sin una confirmación reciente (B-004) se vuelve a /cuenta, donde está el paso de confirmar.
    if (conSesion && codigo === "reautenticacion_requerida") {
      return redirectResponse(`/cuenta?error=${codigo}&proveedor=${provider}`);
    }
    return redirectResponse(loginErrorPath(codigo, provider));
  }

  const { url, vinculo } = (body ?? {}) as Partial<OAuthStartApi>;
  if (!isAuthorizeUrl(provider, url) || !isRandomValue(vinculo)) {
    return redirectResponse(loginErrorPath("no_disponible", provider));
  }
  return redirectResponse(url, [vinculoCookie(vinculo)]);
}
