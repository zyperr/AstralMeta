/**
 * Escapa los comodines de LIKE/ILIKE (`%`, `_`) y la barra `\` para que el
 * texto del usuario se busque de forma literal. Postgres usa `\` como escape
 * por defecto, así que no hace falta cláusula ESCAPE.
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** Patrón "contiene" (`%valor%`) con el valor ya escapado. */
export function containsPattern(value: string): string {
  return `%${escapeLike(value)}%`;
}
