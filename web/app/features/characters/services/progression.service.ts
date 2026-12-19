import { cache } from "react";
import type { ExpTable, ProgressionExpApi } from "../interfaces/character.interface";
import { apiGet } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toExpTable } from "../utils/character.materials.adapter";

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
