import type {
  LightCone,
  LightConeApi,
  LightConeCatalog,
  PaginatedResult,
} from "../interfaces/light-cone.interface";
import { apiGet } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toLightCone } from "../utils/light-cone.adapter";

/**
 * Devuelve el catálogo de conos de luz desde el backend.
 *
 * Se ejecuta en el servidor (la página es un Server Component), así que
 * la URL del backend no se expone al navegador y no hace falta configurar CORS.
 * El resultado se guarda una hora para no pedirlo en cada visita, y además se invalida al sincronizar (tag `light-cones`).
 */
export async function getLightCones(): Promise<LightConeCatalog> {
  const { data } = await apiGet<PaginatedResult<LightConeApi>>(
    "light-cones?limit=300",
    CACHE_TAGS.lightCones,
    "Error al pedir conos de luz",
  );

  // toLightCone devuelve null si no reconoce la vía o la rareza; esos conos se omiten.
  const items = data
    .map(toLightCone)
    .filter((cone): cone is LightCone => cone !== null);

  // El backend todavía no informa el parche, por eso va fijo.
  return { patch: "2.6", items };
}
