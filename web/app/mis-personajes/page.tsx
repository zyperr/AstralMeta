import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionToken } from "../core/services/session.service";
import { ROUTES } from "../core/utils/routes";
import { ServiceUnavailableError } from "../core/utils/service-unavailable";
import { CharactersView } from "../features/player-characters/components/CharactersView";
import { loadGameAccount, loadPlayerCharacters } from "../features/player-characters/services/game-account.service";

export const metadata: Metadata = {
  title: "Mis personajes",
  alternates: { canonical: ROUTES.misPersonajes },
  robots: { index: false, follow: false },
};

const LOGIN = `/ingresar?next=${ROUTES.misPersonajes}`;

/** Los personajes guardados del jugador (US-16, R20). Exige sesión; solo el dueño los ve (R22). */
export default async function MisPersonajesPage() {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN);

  const [game, characters] = await Promise.all([loadGameAccount(token), loadPlayerCharacters(token)]);
  if (game.status === "unauthorized" || characters.status === "unauthorized") redirect(LOGIN);
  // Sin la lista no hay qué mostrar. Si solo falla el estado del UID, la lista se ve igual (sin sincronizar).
  if (characters.status !== "ok") throw new ServiceUnavailableError("Respuesta de /player-characters desconocida.");

  return (
    <CharactersView account={game.status === "ok" ? game.data.account : null} characters={characters.data} />
  );
}
