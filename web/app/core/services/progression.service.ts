import { cache } from "react";
import { apiGet } from "../utils/api";
import { CACHE_TAGS } from "../utils/cache-tags";
import { toExpTable, type ExpTable, type ProgressionExpApi } from "../utils/character-materials";

/**
 * Tabla de EXP de nivel de personaje y libros de EXP. Devuelve null si la respuesta no trae datos válidos.
 * Se guarda una hora y además se invalida al sincronizar la progresión.
 * Va envuelta en `cache` para compartir la petición dentro de un mismo render.
 */
export const getExpTable = cache(async (): Promise<ExpTable | null> => {
  const api = await apiGet<ProgressionExpApi>(
    "progression/exp?type=1",
    CACHE_TAGS.progression,
    "Error al pedir la tabla de EXP",
  );
  return toExpTable(api);
});
