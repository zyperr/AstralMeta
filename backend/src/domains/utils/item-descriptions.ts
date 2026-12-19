import type { DimbreathItemConfigRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';
import { textMapKey } from '../../dimbreath/text-map.js';

/**
 * id de ítem -> hash de su descripción (ItemDesc) en ItemConfig.json, solo para los ids pedidos.
 * Ignora filas inválidas o sin ItemDesc; devuelve un mapa vacío si la entrada no es un array.
 */
export function descriptionHashesById(
  rows: unknown,
  ids: Set<number>,
): Map<number, string> {
  const result = new Map<number, string>();
  if (!Array.isArray(rows)) return result;
  for (const row of rows as Partial<DimbreathItemConfigRow>[]) {
    if (!row || typeof row.ID !== 'number' || !ids.has(row.ID)) continue;
    const hash = row.ItemDesc?.Hash;
    if (typeof hash === 'string' && hash !== '') result.set(row.ID, hash);
  }
  return result;
}

/**
 * Resuelve id -> descripción con el TextMap (clave sin signo, ver textMapKey).
 * Descarta textos vacíos o de solo espacios y quita los espacios de los extremos.
 * Las etiquetas del juego se dejan tal cual: la web las limpia.
 */
export function buildDescriptionMap(
  hashes: Map<number, string>,
  textMap: Map<string, string>,
): Map<number, string> {
  const result = new Map<number, string>();
  for (const [id, hash] of hashes) {
    const text = textMap.get(textMapKey(hash))?.trim();
    if (text) result.set(id, text);
  }
  return result;
}
