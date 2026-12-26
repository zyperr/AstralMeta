import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AuthUser } from "../interfaces/auth.interface";
import { decideAccess, type Access } from "../utils/access";
import { ServiceUnavailableError } from "../utils/auth.errors";
import { SESSION_COOKIE, isTokenShape } from "../utils/session-cookie";
import { requestMe } from "./auth-api.service";

/** Estado de la sesión actual, consultado a la API una sola vez por petición. */
export const getAccess = cache(async (): Promise<Access> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !isTokenShape(token)) return { status: "anonymous" };
  return decideAccess(await requestMe(token));
});

/**
 * Control de acceso de administración. Toda página y Server Action de administración debe llamarla;
 * en una Server Action, en la primera línea, porque se puede invocar con un POST directo.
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
      redirect("/admin/login");
    default:
      throw new ServiceUnavailableError();
  }
}
