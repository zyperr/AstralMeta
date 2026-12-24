/** Dígitos finales del id de una habilidad, tras el prefijo del personaje. */
export const SKILL_ID_DIGITS = 2;

/** Dígitos finales del id de un nodo del árbol (rastros y mejoras), tras el prefijo. */
export const TREE_NODE_ID_DIGITS = 3;

/**
 * Criterio de versiones de un personaje: el id de un nodo (habilidad o rastro) es el id del
 * personaje (normal) o "1" + id (mejorado) seguido de `suffixDigits` dígitos
 * (`SKILL_ID_DIGITS` o `TREE_NODE_ID_DIGITS`). Cada grupo conserva el orden de entrada.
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
