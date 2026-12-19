export const TEXT_MAP_EN_PATH = 'TextMap/TextMapEN.json';
export const TEXT_MAP_ES_PATH = 'TextMap/TextMapES.json';

/**
 * Los hashes de Dimbreath son enteros de 64 bits escritos como número en el JSON:
 * JSON.parse los redondea. Se convierten a string antes de parsear.
 */
export function parseHashesAsStrings(raw: string): unknown {
  return JSON.parse(raw.replace(/"Hash"\s*:\s*(-?\d+)/g, '"Hash":"$1"'));
}

/**
 * Clave del TextMap para un hash. Si el hash viene con signo (entero de 64 bits
 * interpretado como con signo) se convierte a su equivalente sin signo, que es
 * como figura en TextMapES.json.
 */
export function textMapKey(hash: string): string {
  return hash.startsWith('-') ? (BigInt(hash) + 2n ** 64n).toString() : hash;
}

/**
 * Busca en el TextMap (como texto, sin parsearlo entero para no disparar la memoria)
 * solo las claves pedidas. Devuelve hash -> texto desescapado, con los saltos de
 * línea doblemente escapados (`\\n`) convertidos a saltos reales.
 */
export function extractTextMapEntries(
  raw: string,
  hashes: Iterable<string>,
): Map<string, string> {
  const wanted = new Set(hashes);
  const found = new Map<string, string>();
  if (wanted.size === 0) return found;

  const pattern = /"(\d+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const key = match[1];
    if (!wanted.has(key)) continue;
    const text = JSON.parse(`"${match[2]}"`) as string;
    found.set(key, text.replaceAll('\\n', '\n'));
    if (found.size === wanted.size) break;
  }
  return found;
}
