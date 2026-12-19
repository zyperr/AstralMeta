/** Frase (sin tildes, en minúsculas) con la que los textos de obtención mencionan el Universo Simulado. */
export const SIMULATED_UNIVERSE_PHRASE = 'universo simulado';

/** Patrón LIKE de SQL para la misma frase (se compara contra lower(texto)). */
export const SIMULATED_UNIVERSE_SQL_PATTERN = `%${SIMULATED_UNIVERSE_PHRASE}%`;

/** Minúsculas y sin diacríticos, para comparar textos sin importar tildes ni mayúsculas. */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Indica si algún texto de obtención menciona el Universo Simulado ("Universo Diferenciado" no cuenta). */
export function mentionsSimulatedUniverse(
  comeFrom: string[] | null | undefined,
): boolean {
  return (comeFrom ?? []).some((text) =>
    normalize(text).includes(SIMULATED_UNIVERSE_PHRASE),
  );
}
