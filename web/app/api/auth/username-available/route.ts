import { requestUsernameAvailable } from "../../../features/auth/services/auth-api.service";

const MAX_LENGTH = 64;

/**
 * Disponibilidad del nombre de usuario mientras se escribe (R11). Reenvía la IP del visitante para
 * el límite de consultas de la API y nunca la cookie de sesión.
 */
export async function GET(request: Request) {
  const u = new URL(request.url).searchParams.get("u") ?? "";
  if (!u || u.length > MAX_LENGTH) {
    return Response.json({ message: "Falta el nombre de usuario." }, { status: 400 });
  }

  const { status, body, retryAfter } = await requestUsernameAvailable(u, request.headers);
  if (status === null) {
    return Response.json({ message: "No disponible" }, { status: 503 });
  }
  const headers = new Headers({ "cache-control": "no-store" });
  if (retryAfter) headers.set("retry-after", retryAfter);
  return Response.json(body ?? {}, { status, headers });
}
