import { cache } from "react";
import type { ExpTable, ProgressionExpApi } from "../interfaces/character.interface";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toExpTable } from "../utils/character.materials.adapter";

const API_URL = process.env.API_URL;

/**
 * Tabla de EXP de nivel de personaje y libros de EXP. Devuelve null si la respuesta no trae datos válidos.
 * Se guarda una hora y además se invalida al sincronizar la progresión.
 * Va envuelta en `cache` para compartir la petición dentro de un mismo render.
 */
export const getExpTable = cache(async (): Promise<ExpTable | null> => {
  const res = await fetch(`${API_URL}progression/exp?type=1`, {
    next: { revalidate: 3600, tags: [CACHE_TAGS.progression] },
  });

  if (!res.ok) {
    throw new Error(`Error al pedir la tabla de EXP: ${res.status}`);
  }

  return toExpTable((await res.json()) as ProgressionExpApi);
});
