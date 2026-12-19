import { apiUrl } from "../../core/utils/api";
import { CACHE_TAGS } from "../../core/utils/cache-tags";

/**
 * Proxy del índice de búsqueda global (Ctrl+K). El navegador no puede llamar al backend
 * directo (API_URL solo existe en el servidor y no hay CORS), así que pasa por aquí.
 * El caché de datos de Next guarda la respuesta 300 s (o hasta que el sync invalide el tag `search-index`); las respuestas con error no se guardan,
 * por eso la revalidación va en el fetch y no en el segmento (un 502 no debe quedar cacheado).
 */
export async function GET() {
  try {
    const res = await fetch(apiUrl("search/index"), {
      next: { revalidate: 300, tags: [CACHE_TAGS.searchIndex] },
    });
    if (!res.ok) throw new Error(`El backend respondió ${res.status}`);
    return Response.json(await res.json());
  } catch {
    return Response.json(
      { message: "No se pudo cargar el índice de búsqueda" },
      { status: 502 },
    );
  }
}
