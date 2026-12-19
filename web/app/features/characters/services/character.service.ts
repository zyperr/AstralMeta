import { cache } from "react";
import type {
  CharacterCardData,
  CharacterDetail,
  CharacterDetailApi,
  PaginatedCharacters,
} from "../interfaces/character.interface";
import { apiGet, apiGetOrNull } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toCharacterCard, toCharacterDetail } from "../utils/character.adapter";

/**
 * Todos los personajes para la galería. Se pide la lista completa una vez (son ~100) y se
 * filtra en el navegador, así los filtros responden sin recargar (US-03 / brief).
 * Corre en el servidor; el resultado se guarda una hora y además se invalida al sincronizar.
 */
export async function getCharacterGallery(): Promise<CharacterCardData[]> {
  const { data } = await apiGet<PaginatedCharacters>(
    "characters?limit=500",
    CACHE_TAGS.characters,
    "Error al pedir personajes",
  );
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
  const api = await apiGetOrNull<CharacterDetailApi>(
    `characters/${id}`,
    CACHE_TAGS.characters,
    `Error al pedir el personaje ${id}`,
  );
  return api ? toCharacterDetail(api) : null;
});
