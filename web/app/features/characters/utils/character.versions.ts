/**
 * Criterio de versiones de un personaje: el id de un nodo (habilidad o rastro) es el id del
 * personaje (normal) o "1" + id (mejorado) seguido de `suffixDigits` dígitos. Las habilidades
 * usan 2 y los nodos del árbol 3. Cada grupo conserva el orden de entrada.
 */
export function splitByVersion<T extends { id: number }>(
  characterId: number,
  items: readonly T[],
  suffixDigits: number,
): { normal: T[]; enhanced: T[]; unknown: T[] } {
  const normalPrefix = String(characterId);
  const enhancedPrefix = `1${characterId}`;
  const groups: { normal: T[]; enhanced: T[]; unknown: T[] } = {
    normal: [],
    enhanced: [],
    unknown: [],
  };

  for (const item of items) {
    const prefix = String(item.id).slice(0, -suffixDigits);
    if (prefix === normalPrefix) groups.normal.push(item);
    else if (prefix === enhancedPrefix) groups.enhanced.push(item);
    else groups.unknown.push(item);
  }

  return groups;
}
