import { isIP } from "node:net";

let warned = false;

// Sin esta configuración la API ve a todos los visitantes con la IP del servidor de Next.
function warnMissingConfig(secret: string | undefined, headerName: string | undefined) {
  if (warned || process.env.NODE_ENV !== "production") return;
  warned = true;
  const missing = [!secret && "WEB_PROXY_SECRET", !headerName && "CLIENT_IP_HEADER"]
    .filter(Boolean)
    .join(" y ");
  console.warn(
    `Falta configurar ${missing} en la web: no se envía la IP del visitante a la API y todos los visitantes comparten el límite de intentos de inicio de sesión.`,
  );
}

/**
 * Headers con la IP real del visitante para la API, o {} si no se puede confiar en ella.
 *
 * Supuesto: CLIENT_IP_HEADER nombra un header que la plataforma SOBRESCRIBE siempre (x-real-ip
 * detrás de nginx, x-vercel-forwarded-for en Vercel), y Next no es alcanzable salteando ese proxy.
 * En x-forwarded-for el visitante puede escribir la primera entrada: por eso una lista nunca se
 * reenvía.
 */
export function buildClientIpHeaders(
  requestHeaders: Headers,
  env: { secret?: string; headerName?: string },
): Record<string, string> {
  const secret = env.secret?.trim();
  const headerName = env.headerName?.trim();
  if (!secret || !headerName) {
    warnMissingConfig(secret, headerName);
    return {};
  }

  let value: string | null;
  try {
    value = requestHeaders.get(headerName);
  } catch {
    // Headers.get lanza TypeError si el nombre configurado no es un header válido.
    return {};
  }

  const ip = value?.trim();
  if (!ip || !isIP(ip)) return {};
  return { "x-client-ip": ip, "x-web-proxy-secret": secret };
}
