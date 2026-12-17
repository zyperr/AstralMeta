import { cache } from "react";
import type {
  CharacterCardData,
  CharacterDetail,
  CharacterDetailApi,
  PaginatedCharacters,
} from "../interfaces/character.interface";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toCharacterCard, toCharacterDetail } from "../utils/character.adapter";

const API_URL = process.env.API_URL;

/**
 * Todos los personajes para la galería. Se pide la lista completa una vez (son ~100) y se
 * filtra en el navegador, así los filtros responden sin recargar (US-03 / brief).
 * Corre en el servidor; el resultado se guarda una hora y además se invalida al sincronizar.
 */
export async function getCharacterGallery(): Promise<CharacterCardData[]> {
  const res = await fetch(`${API_URL}characters?limit=500`, {
    next: { revalidate: 3600, tags: [CACHE_TAGS.characters] },
  });

  if (!res.ok) {
    throw new Error(`Error al pedir personajes: ${res.status}`);
  }

  const { data } = (await res.json()) as PaginatedCharacters;
  return data
    .map(toCharacterCard)
    .filter((c): c is CharacterCardData => c !== null);
}

/**
 * Un personaje con sus promociones. Devuelve null si no existe (404) o si no se reconoce.
 * Se guarda una hora y además se invalida al sincronizar.
 * Va envuelta en `cache` para que generateMetadata y la página compartan una sola petición.
 */
export const getCharacterById = cache(async (id: number): Promise<CharacterDetail | null> => {
  const res = await fetch(`${API_URL}characters/${id}`, {
    next: { revalidate: 3600, tags: [CACHE_TAGS.characters] },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Error al pedir el personaje ${id}: ${res.status}`);
  }

  return toCharacterDetail((await res.json()) as CharacterDetailApi);
});

export async function getCharacters(
  page = 1,
  limit = 10,
  name?: string,
  element?: string,
  path?: string,
): Promise<PaginatedCharacters> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (name) params.append("name", name);
  if (element) params.append("element", element);
  if (path) params.append("path", path);

  const response = await fetch(`${API_URL}characters?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Error al pedir personajes: ${response.status}`);
  }
  return response.json();
}
