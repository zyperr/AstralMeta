/** Entero desde 1, sin ceros a la izquierda y de hasta 9 cifras: cabe en un `integer` de la base. */
const ROUTE_ID = /^[1-9]\d{0,8}$/;

/**
 * El `[characterId]` de las rutas de Mis personajes. Como el `IdParamDto` del backend, rechaza el 0; además
 * rechaza los ceros a la izquierda, que serían otra URL del mismo personaje. `null` es `notFound()`.
 */
export function parseCharacterRouteId(value: string): number | null {
  return ROUTE_ID.test(value) ? Number(value) : null;
}
