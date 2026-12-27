import type { CharacterTeams } from "../interfaces/character-teams.interface";
import { apiGetOrNull } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { toCharacterTeams } from "../utils/character.teams.adapter";

/**
 * Equipos y sinergias de un personaje (GET /characters/:id/teams), con su propia etiqueta de
 * caché (`team-stats`). Nunca lanza: si la API falla, no responde o la forma no se reconoce
 * devuelve null y la ficha se muestra igual, sin la sección (R19).
 */
export async function getCharacterTeams(id: number): Promise<CharacterTeams | null> {
  try {
    const api = await apiGetOrNull<unknown>(
      `characters/${id}/teams`,
      CACHE_TAGS.teamStats,
      `Error al pedir los equipos del personaje ${id}`,
    );
    return api === null ? null : toCharacterTeams(api);
  } catch (error) {
    console.warn(error instanceof Error ? error.message : "Error al pedir los equipos del personaje");
    return null;
  }
}
