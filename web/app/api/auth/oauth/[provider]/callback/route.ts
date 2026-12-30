import { issuedCookie } from "../../../../../core/utils/session-cookie";
import type {
  OAuthCallbackApi,
  OAuthProvider,
} from "../../../../../features/auth/interfaces/auth.interface";
import { requestOAuthCallback } from "../../../../../features/auth/services/auth-api.service";
import {
  MAX_CODE_LENGTH,
  MAX_STATE_LENGTH,
  VINCULO_COOKIE,
  type CookieSpec,
  clearedVinculoCookie,
  continuePage,
  isOAuthProvider,
  isRandomValue,
  loginErrorPath,
  oauthErrorCode,
  pendienteCookie,
  readCookie,
} from "../../../../../features/auth/utils/oauth";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

type Outcome = { path: string; cookies: CookieSpec[] };

async function resolve(request: Request, provider: OAuthProvider): Promise<Outcome> {
  const failure = (codigo: string): Outcome => ({
    path: loginErrorPath(codigo, provider),
    cookies: [],
  });
  const query = new URL(request.url).searchParams;
  const providerError = query.get("error");
  if (providerError !== null) {
    return failure(providerError === "access_denied" ? "cancelado" : "oauth_invalido");
  }

  const code = query.get("code");
  const state = query.get("state");
  const vinculo = readCookie(request, VINCULO_COOKIE);
  if (
    !code ||
    !state ||
    code.length > MAX_CODE_LENGTH ||
    state.length > MAX_STATE_LENGTH ||
    !isRandomValue(vinculo)
  ) {
    return failure("oauth_invalido");
  }

  const { status, body, session } = await requestOAuthCallback(
    provider,
    { code, state, vinculo },
    request.headers,
  );
  if (status !== 200) return failure(oauthErrorCode(status, body));

  const resultado = body as Partial<OAuthCallbackApi> | undefined;
  switch (resultado?.resultado) {
    case "sesion":
      // Un 200 sin cookie utilizable es una falla de la API.
      return session
        ? { path: "/", cookies: [issuedCookie(session.token, session.maxAge)] }
        : failure("no_disponible");
    case "vinculado":
      return { path: `/cuenta?vinculado=${provider}`, cookies: [] };
    case "confirmado":
      return { path: `/cuenta?confirmado=${provider}`, cookies: [] };
    case "elegir_usuario": {
      const { pendiente } = resultado as { pendiente?: unknown };
      return isRandomValue(pendiente)
        ? { path: `/registro/usuario?proveedor=${provider}`, cookies: [pendienteCookie(pendiente)] }
        : failure("no_disponible");
    }
    default:
      return failure("no_disponible");
  }
}

/**
 * Vuelta de Google o Discord (US-24). Termina el flujo en la API, borra la cookie de vínculo y responde
 * una página que navega del lado del cliente, para que el destino ya vea la sesión (SameSite=Strict).
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { provider } = await params;
  if (!isOAuthProvider(provider)) return new Response(null, { status: 404 });

  const { path, cookies } = await resolve(request, provider);
  return continuePage(path, [clearedVinculoCookie(), ...cookies]);
}
