import type { MetadataRoute } from "next";
import { ROUTES } from "./core/utils/routes";
import { SITE_URL } from "./core/utils/site";
import { getCharacterGallery } from "./features/characters/services/character.service";
import { getMaterials } from "./features/materials/services/material.service";

// Si la API no estaba disponible en el build, el sitemap se regenera pasada la hora.
export const revalidate = 3600;

const STATIC_ROUTES = [
  ROUTES.home,
  ROUTES.characters,
  ROUTES.tierList,
  ROUTES.lightCones,
  ROUTES.materials,
  ROUTES.calculator,
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [characters, materials] = await Promise.allSettled([
    getCharacterGallery(),
    getMaterials(),
  ]);

  const paths: string[] = [...STATIC_ROUTES];

  if (characters.status === "fulfilled") {
    paths.push(...characters.value.map((c) => ROUTES.character(c.id)));
  } else {
    console.error("Sitemap: no se pudo cargar la lista de personajes.", characters.reason);
  }

  if (materials.status === "fulfilled") {
    paths.push(...materials.value.map((m) => ROUTES.material(m.id)));
  } else {
    console.error("Sitemap: no se pudo cargar la lista de materiales.", materials.reason);
  }

  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
