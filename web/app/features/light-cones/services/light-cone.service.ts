import type { LightConeCatalog } from "../interfaces/light-cone.interface";
import { LIGHT_CONES_MOCK } from "../data/light-cones.mock";

/**
 * Devuelve el catálogo de conos de luz.
 *
 * Por ahora lee datos de ejemplo porque el backend aún no expone el recurso.
 * Cuando exista el endpoint, reemplazar el cuerpo por algo como:
 *
 *   const response = await fetch(`${process.env.API_URL}light-cones`);
 *   if (!response.ok) throw new Error(`Error fetching light cones: ${response.statusText}`);
 *   return response.json();
 *
 * La vista solo depende de `LightConeCatalog`, así que basta con adaptar la
 * respuesta a esa forma aquí.
 */
export async function getLightCones(): Promise<LightConeCatalog> {
  return { patch: "2.6", items: LIGHT_CONES_MOCK };
}
