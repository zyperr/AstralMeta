import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP, isIPv4 } from 'node:net';

export type RequestConIp = {
  headers: Record<string, string | string[] | undefined>;
  socket: { remoteAddress?: string };
};

const PREFIJO_IPV4 = '::ffff:';

// Comparar los hashes evita ramificar según el largo del secreto recibido.
function coincide(recibido: string, esperado: string): boolean {
  const hash = (valor: string) => createHash('sha256').update(valor).digest();
  return timingSafeEqual(hash(recibido), hash(esperado));
}

function normalizar(ip: string): string {
  const resto = ip.slice(PREFIJO_IPV4.length);
  const esMapeada = ip.toLowerCase().startsWith(PREFIJO_IPV4) && isIPv4(resto);
  return (esMapeada ? resto : ip).toLowerCase();
}

/**
 * IP del visitante. `x-client-ip` solo vale si lo acompaña el secreto compartido
 * con el servidor web; en cualquier otro caso se usa la IP de la conexión.
 */
export function obtenerIpCliente(
  request: RequestConIp,
  secretoProxy: string | undefined,
): string {
  const esperado = secretoProxy?.trim();
  const recibido = request.headers['x-web-proxy-secret'];

  if (
    esperado &&
    typeof recibido === 'string' &&
    coincide(recibido, esperado)
  ) {
    const header = request.headers['x-client-ip'];
    const informada = typeof header === 'string' ? header.trim() : '';
    if (isIP(informada)) return normalizar(informada);
  }

  const directa = request.socket.remoteAddress;
  return directa ? normalizar(directa) : 'desconocida';
}
