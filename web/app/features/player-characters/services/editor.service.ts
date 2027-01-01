import "server-only";
import { cache } from "react";
import { apiGet, apiGetOrNull } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import type { EditorCatalog, EditorCone, PickerCharacter, RelicCatalog } from "../interfaces/character-editor.interface";
import { toEditorCatalog, toEditorCones, toPickerCharacters } from "../utils/editor.adapter";
import { toRelicCatalog } from "../utils/relic-catalog.adapter";

/**
 * Catálogo público para el editor y el selector, compactado en el servidor: al navegador solo llega lo que
 * la pantalla usa (punto 8). Se cachea como el resto del catálogo y se invalida al sincronizar.
 */

export type EditorLoad<T> = { status: "ok"; data: T } | { status: "not-found" } | { status: "unavailable" };

const UNAVAILABLE = { status: "unavailable" } as const;

/** El personaje con su árbol de trazas, Eidolones y cono recomendado. 404 del catálogo: no existe. */
export const loadEditorCatalog = cache(async (characterId: number): Promise<EditorLoad<EditorCatalog>> => {
  try {
    const body = await apiGetOrNull<unknown>(`characters/${characterId}`, CACHE_TAGS.characters, `Error al pedir el personaje ${characterId}`);
    if (body === null) return { status: "not-found" };
    const data = toEditorCatalog(body, characterId);
    return data ? { status: "ok", data } : UNAVAILABLE;
  } catch {
    console.error(`No se pudo leer el catálogo del personaje ${characterId}.`);
    return UNAVAILABLE;
  }
});

/** Solo los conos de la vía del personaje (`apiPath`: `Rogue`). */
export const loadEditorCones = cache(async (apiPath: string): Promise<EditorLoad<EditorCone[]>> => {
  try {
    const query = new URLSearchParams({ path: apiPath, limit: "300" });
    const body = await apiGet<unknown>(`light-cones?${query}`, CACHE_TAGS.lightCones, "Error al pedir los conos de luz");
    const data = toEditorCones(body, apiPath);
    return data ? { status: "ok", data } : UNAVAILABLE;
  } catch {
    console.error("No se pudo leer el catálogo de conos de luz.");
    return UNAVAILABLE;
  }
});

/**
 * Piezas, sets y afijos de las reliquias (T10b), compactados: solo llegan a la ruta de edición. Van con el tag
 * de personajes porque la sincronización de reliquias lo invalida (`POST /relics/sync`).
 */
export const loadRelicCatalog = cache(async (): Promise<EditorLoad<RelicCatalog>> => {
  try {
    const [relics, sets, affixes] = await Promise.all([
      apiGet<unknown>("relics", CACHE_TAGS.characters, "Error al pedir las reliquias"),
      apiGet<unknown>("relics/sets?limit=500", CACHE_TAGS.characters, "Error al pedir los sets de reliquias"),
      apiGet<unknown>("relics/affixes", CACHE_TAGS.characters, "Error al pedir los stats de las reliquias"),
    ]);
    const data = toRelicCatalog(relics, sets, affixes);
    return data ? { status: "ok", data } : UNAVAILABLE;
  } catch {
    console.error("No se pudo leer el catálogo de reliquias.");
    return UNAVAILABLE;
  }
});

/** Los personajes del selector de "Agregar". */
export const loadPickerCharacters = cache(async (): Promise<EditorLoad<PickerCharacter[]>> => {
  try {
    const body = await apiGet<unknown>("characters?limit=500", CACHE_TAGS.characters, "Error al pedir personajes");
    const data = toPickerCharacters(body);
    return data ? { status: "ok", data } : UNAVAILABLE;
  } catch {
    console.error("No se pudo leer el catálogo de personajes.");
    return UNAVAILABLE;
  }
});
