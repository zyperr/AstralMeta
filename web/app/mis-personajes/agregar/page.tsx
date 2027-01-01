import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionToken } from "../../core/services/session.service";
import { ROUTES } from "../../core/utils/routes";
import type { SearchParams } from "../../core/utils/search-params";
import { ServiceUnavailableError } from "../../core/utils/service-unavailable";
import { CharacterPicker } from "../../features/player-characters/components/CharacterPicker";
import { loadPickerCharacters } from "../../features/player-characters/services/editor.service";
import { loadPlayerCharacters } from "../../features/player-characters/services/game-account.service";
import { parsePickerFilters } from "../../features/player-characters/utils/picker.filters";

export const metadata: Metadata = {
  title: "Agregar personaje",
  robots: { index: false, follow: false },
};

const LOGIN = `/ingresar?next=${ROUTES.misPersonajesAgregar}`;

interface PageProps {
  searchParams: Promise<SearchParams>;
}

/** Elegir el personaje por su retrato (R36). Uno que ya se tiene abre su edición en lugar de repetirse (R27). */
export default async function AgregarPersonajePage({ searchParams }: PageProps) {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN);

  const [catalog, saved, params] = await Promise.all([loadPickerCharacters(), loadPlayerCharacters(token), searchParams]);
  if (saved.status === "unauthorized") redirect(LOGIN);
  if (saved.status !== "ok") throw new ServiceUnavailableError("Respuesta de /player-characters desconocida.");
  if (catalog.status !== "ok") throw new ServiceUnavailableError("Catálogo de personajes no disponible.");

  return <CharacterPicker characters={catalog.data} ownedIds={saved.data.map((c) => c.id)} initialFilters={parsePickerFilters(params)} />;
}
