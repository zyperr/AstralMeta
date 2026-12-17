import type { DimbreathItemAvatarRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

/** id de personaje -> hash del texto de introducción (ignora filas sin hash). */
export function introHashesById(
  rows: DimbreathItemAvatarRow[],
): Map<number, string> {
  const result = new Map<number, string>();
  for (const row of rows) {
    const hash = row.ItemBGDesc?.Hash;
    if (hash) result.set(row.ID, hash);
  }
  return result;
}

/**
 * Arma id -> introducción. Un texto vacío, solo espacios o sin hash cuenta
 * como faltante y se devuelve en `missing`.
 */
export function buildIntroMap(
  ids: number[],
  hashesById: Map<number, string>,
  texts: Map<string, string>,
): { intros: Map<number, string>; missing: number[] } {
  const intros = new Map<number, string>();
  const missing: number[] = [];
  for (const id of ids) {
    const hash = hashesById.get(id);
    const text = hash ? texts.get(hash) : undefined;
    if (text && text.trim() !== '') intros.set(id, text);
    else missing.push(id);
  }
  return { intros, missing };
}
