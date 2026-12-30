import { requestMe } from "../../../core/services/private-api.service";
import { SESSION_COOKIE, isTokenShape } from "../../../core/utils/session-cookie";
import { toSessionUser } from "../../../features/auth/utils/account.adapter";
import { readCookie } from "../../../features/auth/utils/oauth";

const json = (body: unknown) => Response.json(body, { headers: { "cache-control": "no-store" } });

/**
 * Sesión para el encabezado (US-24). Lo consulta el navegador: así el layout no lee cookies y las
 * páginas de catálogo siguen siendo estáticas. Nunca devuelve el id ni el token.
 */
export async function GET(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !isTokenShape(token)) return json({ usuario: null });

  const { status, body } = await requestMe(token);
  if (status === 401) return json({ usuario: null });
  const usuario = status === 200 ? toSessionUser(body) : null;
  return json(usuario ? { usuario } : { usuario: null, disponible: false });
}
