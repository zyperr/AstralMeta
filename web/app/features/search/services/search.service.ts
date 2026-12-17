import type {
  SearchEntry,
  SearchIndexApi,
} from "../interfaces/search.interface";
import { toSearchIndex } from "../utils/search.adapter";

/** Corre en el navegador: pasa por el route handler porque API_URL solo existe en el servidor. */
export async function fetchSearchIndex(signal?: AbortSignal): Promise<SearchEntry[]> {
  const res = await fetch("/api/search-index", { signal });
  if (!res.ok) {
    throw new Error(`No se pudo cargar el índice de búsqueda (${res.status})`);
  }
  return toSearchIndex((await res.json()) as SearchIndexApi);
}

let cached: Promise<SearchEntry[]> | null = null;

/**
 * Carga el índice una sola vez por sesión del navegador, aunque se llame muchas veces.
 * Si la petición falla se descarta la promesa guardada, para que el reintento vuelva a pedir.
 */
export function loadSearchIndex(): Promise<SearchEntry[]> {
  if (!cached) {
    const request = fetchSearchIndex();
    cached = request;
    request.catch(() => {
      if (cached === request) cached = null;
    });
  }
  return cached;
}
