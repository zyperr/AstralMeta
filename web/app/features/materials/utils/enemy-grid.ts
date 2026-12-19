/**
 * Con más enemigos que esto la lista se pliega. 12 es múltiplo de 1, 2 y 3 columnas (las de la
 * grilla), así que el último renglón visible siempre queda completo, sin huecos.
 */
export const COLLAPSED_COUNT = 12;

export type EnemyFilter = "all" | "simulated";

interface EnemyGridItem {
  key: number;
  /** true si el enemigo aparece en algún mundo del Universo Simulado. */
  simulated?: boolean;
}

/**
 * Qué tarjetas de la grilla se ven con el filtro y el plegado actuales. `matching` es cuántas
 * pasan el filtro y `collapsible` indica si hay más de `limit` (entonces hay botón "Ver todos").
 */
export function visibleEnemyKeys(
  items: readonly EnemyGridItem[],
  filter: EnemyFilter,
  expanded: boolean,
  limit: number = COLLAPSED_COUNT,
): { visible: Set<number>; matching: number; collapsible: boolean } {
  const matching = items.filter((item) => filter === "all" || item.simulated);
  const collapsible = matching.length > limit;
  const shown = collapsible && !expanded ? matching.slice(0, limit) : matching;
  return {
    visible: new Set(shown.map((item) => item.key)),
    matching: matching.length,
    collapsible,
  };
}
