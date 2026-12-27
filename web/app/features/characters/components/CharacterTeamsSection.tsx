import { getCharacterTeams } from "../services/character-teams.service";
import { isoDateUtc } from "../utils/character.teams";
import { CharacterTeamsView } from "./CharacterTeamsView";

interface CharacterTeamsSectionProps {
  characterId: number;
  characterName: string;
}

/**
 * Sección "Equipos y sinergias" de la ficha. Hace su propia lectura (etiqueta `team-stats`) y
 * devuelve null si la API falla o no se reconoce la respuesta: el resto de la página no cambia.
 */
export async function CharacterTeamsSection({ characterId, characterName }: CharacterTeamsSectionProps) {
  const teams = await getCharacterTeams(characterId);
  // Sin recolección no hay nada que decir del personaje: todavía no se importaron datos.
  if (!teams?.snapshot) return null;
  return (
    <CharacterTeamsView
      teams={teams}
      characterId={characterId}
      characterName={characterName}
      today={isoDateUtc(new Date())}
    />
  );
}
