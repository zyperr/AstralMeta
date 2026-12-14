import type {
  CharacterCardData,
  PaginatedCharacters,
} from "../interfaces/character.interface";
import { toCharacterCard } from "../utils/character.adapter";

const API_URL = process.env.API_URL;

/**
 * Todos los personajes para la galería. Se pide la lista completa una vez (son ~100) y se
 * filtra en el navegador, así los filtros responden sin recargar (US-03 / brief).
 * Corre en el servidor; el resultado se guarda una hora.
 */
export async function getCharacterGallery(): Promise<CharacterCardData[]> {
  const res = await fetch(`${API_URL}characters?limit=500`, {
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    throw new Error(`Error al pedir personajes: ${res.status}`);
  }

  const { data } = (await res.json()) as PaginatedCharacters;
  return data
    .map(toCharacterCard)
    .filter((c): c is CharacterCardData => c !== null);
}

export async function getCharacterById(id: number) {
  const response = await fetch(`${API_URL}characters/${id}`);

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ message: "Error desconocido" }));
    console.error(`El backend devolvió ${response.status}:`, errorBody);
    throw new Error(`Error al cargar el personaje con ID ${id}`);
  }

  return response.json();
}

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
