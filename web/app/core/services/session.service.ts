import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { decideAccess, type Access, type AuthUser } from "../utils/access";
import { ServiceUnavailableError } from "../utils/service-unavailable";
import { SESSION_COOKIE, isTokenShape } from "../utils/session-cookie";
import { requestMe } from "./private-api.service";

/** Token de la cookie de sesión, o null si falta o no tiene forma de token. No comprueba que valga. */
export async function getSessionToken(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token && isTokenShape(token) ? token : null;
}

/** Estado de la sesión actual, consultado a la API una sola vez por petición. */
export const getAccess = cache(async (): Promise<Access> => {
  const token = await getSessionToken();
  if (!token) return { status: "anonymous" };
  return decideAccess(await requestMe(token));
});

/**
 * Control de acceso de administración. Toda página y Server Action de administración debe llamarla;
 * en una Server Action, en la primera línea, porque se puede invocar con un POST directo.
 * La acción que no puede redirigir (se perdería lo escrito) usa en su lugar getAccess() y devuelve el estado.
 * No confíes en layouts (no se vuelven a ejecutar al navegar) ni en proxy.ts.
 * Falla cerrada: solo retorna si la sesión es de un admin.
 */
export async function requireAdmin(): Promise<AuthUser> {
  const access = await getAccess();
  switch (access.status) {
    case "admin":
      return access.user;
    case "denied":
      redirect("/admin/denegado");
    case "anonymous":
      redirect("/ingresar?next=/admin");
    default:
      throw new ServiceUnavailableError();
  }
}
