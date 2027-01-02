import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionToken } from "../../../core/services/session.service";
import { ROUTES } from "../../../core/utils/routes";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import { CharacterEditor } from "../../../features/player-characters/components/CharacterEditor";
import { loadEditorCatalog, loadEditorCones, loadRelicCatalog } from "../../../features/player-characters/services/editor.service";
import { loadCharactersForEditor } from "../../../features/player-characters/services/game-account.service";
import { parseCharacterRouteId } from "../../../features/player-characters/utils/route-id";

export const metadata: Metadata = {
  title: "Editar personaje",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ characterId: string }>;
}

/**
 * El editor de un personaje (US-16, R27-R28). Si ya está guardado lo edita; si no, lo agrega. Uno que no
 * está en el catálogo es 404. Va en su ruta para que la vista de solo lectura no cargue el editor ni el
 * catálogo de reliquias (T10b), que solo llega acá.
 */
export default async function EditarPersonajePage({ params }: PageProps) {
  const { characterId } = await params;
  const id = parseCharacterRouteId(characterId);
  if (id === null) notFound();

  const login = `/ingresar?next=${ROUTES.misPersonajeEditar(id)}`;
  const token = await getSessionToken();
  if (!token) redirect(login);

  const [catalog, characters] = await Promise.all([loadEditorCatalog(id), loadCharactersForEditor(token, id)]);
  if (characters.status === "unauthorized") redirect(login);
  if (characters.status !== "ok") throw new ServiceUnavailableError("No se pudo leer lo guardado en /player-characters.");
  if (catalog.status === "not-found") notFound();
  if (catalog.status !== "ok") throw new ServiceUnavailableError("Catálogo del personaje no disponible.");

  const [cones, relics] = await Promise.all([loadEditorCones(catalog.data.character.apiPath), loadRelicCatalog()]);
  if (cones.status !== "ok") throw new ServiceUnavailableError("Catálogo de conos de luz no disponible.");
  if (relics.status !== "ok") throw new ServiceUnavailableError("Catálogo de reliquias no disponible.");

  return (
    <CharacterEditor
      key={id}
      catalog={catalog.data}
      cones={cones.data}
      relicCatalog={relics.data}
      stored={characters.data.find((item) => item.id === id) ?? null}
      savedCharacters={characters.data}
    />
  );
}
