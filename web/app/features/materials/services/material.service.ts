import { cache } from "react";
import { apiGet, apiGetOrNull } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import type {
  Material,
  MaterialDetail,
  MaterialDetailApi,
  PaginatedMaterials,
} from "../interfaces/material.interface";
import { toMaterial, toMaterialDetail } from "../utils/material.adapter";

/**
 * Catálogo de materiales de progresión. Se pide completo (son ~200) y se filtra en el navegador.
 * Corre en el servidor; se guarda una hora y además se invalida al sincronizar (tag `materials`).
 */
export async function getMaterials(): Promise<Material[]> {
  const { data } = await apiGet<PaginatedMaterials>(
    "items/materials?limit=300",
    CACHE_TAGS.materials,
    "Error al pedir los materiales",
  );
  // toMaterial devuelve null si no reconoce el subtipo o la rareza; esos ítems se omiten.
  return data.map(toMaterial).filter((m): m is Material => m !== null);
}

/**
 * Un material con sus dominios y enemigos. Devuelve null si no existe (404) o si no es de progresión.
 * Va envuelta en `cache` para que generateMetadata y la página compartan una sola petición.
 */
export const getMaterialById = cache(async (id: number): Promise<MaterialDetail | null> => {
  const api = await apiGetOrNull<MaterialDetailApi>(
    `items/${id}`,
    CACHE_TAGS.materials,
    `Error al pedir el material ${id}`,
  );
  const detail = api ? toMaterialDetail(api) : null;
  console.info(
    `[material.service] items/${id} -> api.characters=${api?.characters ? api.characters.length : "undefined"}, detail.characters=${detail?.characters.length ?? "null"}`,
  );
  return detail;
});
