import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionToken } from "../../core/services/session.service";
import { ROUTES } from "../../core/utils/routes";
import { ServiceUnavailableError } from "../../core/utils/service-unavailable";
import { CharacterStage } from "../../features/player-characters/components/CharacterStage";
import { getCharacterCatalog, loadPlayerCharacters } from "../../features/player-characters/services/game-account.service";
import { parseCharacterRouteId } from "../../features/player-characters/utils/route-id";

export const metadata: Metadata = {
  title: "Mi personaje",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ characterId: string }>;
}

/** Un personaje guardado, solo lectura (US-16, R21). Uno ajeno o inexistente es 404: nunca se distingue. */
export default async function MiPersonajePage({ params }: PageProps) {
  const { characterId } = await params;
  const id = parseCharacterRouteId(characterId);
  if (id === null) notFound();

  const token = await getSessionToken();
  if (!token) redirect(`/ingresar?next=${ROUTES.misPersonaje(id)}`);

  const characters = await loadPlayerCharacters(token);
  if (characters.status === "unauthorized") redirect(`/ingresar?next=${ROUTES.misPersonaje(id)}`);
  if (characters.status !== "ok") throw new ServiceUnavailableError("Respuesta de /player-characters desconocida.");

  const character = characters.data.find((item) => item.id === id);
  if (!character) notFound();

  // Trazas y textos de Eidolones: si el catálogo no responde, el detalle sigue con lo guardado.
  const catalog = await getCharacterCatalog(character.id, character.enhancedId !== null);
  return <CharacterStage character={character} catalog={catalog} />;
}
