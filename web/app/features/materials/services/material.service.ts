import { cache } from "react";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import type {
  Material,
  MaterialDetail,
  MaterialDetailApi,
  PaginatedMaterials,
} from "../interfaces/material.interface";
import { toMaterial, toMaterialDetail } from "../utils/material.adapter";

const API_URL = process.env.API_URL;

/**
 * Catálogo de materiales de progresión. Se pide completo (son ~200) y se filtra en el navegador.
 * Corre en el servidor; se guarda una hora y además se invalida al sincronizar (tag `materials`).
 */
export async function getMaterials(): Promise<Material[]> {
  const res = await fetch(`${API_URL}items/materials?limit=300`, {
    next: { revalidate: 3600, tags: [CACHE_TAGS.materials] },
  });

  if (!res.ok) {
    throw new Error(`Error al pedir los materiales: ${res.status}`);
  }

  const { data } = (await res.json()) as PaginatedMaterials;
  // toMaterial devuelve null si no reconoce el subtipo o la rareza; esos ítems se omiten.
  return data.map(toMaterial).filter((m): m is Material => m !== null);
}

/**
 * Un material con sus dominios y enemigos. Devuelve null si no existe (404) o si no es de progresión.
 * Va envuelta en `cache` para que generateMetadata y la página compartan una sola petición.
 */
export const getMaterialById = cache(async (id: number): Promise<MaterialDetail | null> => {
  const res = await fetch(`${API_URL}items/${id}`, {
    next: { revalidate: 3600, tags: [CACHE_TAGS.materials] },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Error al pedir el material ${id}: ${res.status}`);
  }

  return toMaterialDetail((await res.json()) as MaterialDetailApi);
});
