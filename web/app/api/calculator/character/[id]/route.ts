import { apiGetOrNull } from "../../../../core/utils/api";
import { CACHE_TAGS } from "../../../../core/utils/cache-tags";
import type { CharacterDetailApi } from "../../../../features/characters/interfaces/character.interface";
import { toMaterialCosts } from "../../../../features/characters/utils/character.materials.adapter";

const ID_PATTERN = /^\d+$/;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Devuelve los costos de materiales de un personaje para la calculadora de equipo (US-11).
 * Proxy al backend para mantener API_URL solo en el servidor y aprovechar la caché por tag.
 */
export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) {
    return Response.json({ message: "ID de personaje inválido" }, { status: 400 });
  }

  const characterId = parseInt(id, 10);
  try {
    const api = await apiGetOrNull<CharacterDetailApi>(
      `characters/${characterId}`,
      CACHE_TAGS.characters,
      `Error al pedir el personaje ${characterId}`,
    );
    if (!api) {
      return Response.json(
        { message: `No se encontró ningún personaje con el ID ${characterId}` },
        { status: 404 },
      );
    }
    return Response.json({ costs: toMaterialCosts(api) });
  } catch {
    return Response.json(
      { message: "No se pudieron cargar los materiales del personaje" },
      { status: 502 },
    );
  }
}
