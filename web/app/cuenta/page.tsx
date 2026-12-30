import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccess, getSessionToken } from "../core/services/session.service";
import { one } from "../core/utils/search-params";
import { ServiceUnavailableError } from "../core/utils/service-unavailable";
import { AccountView } from "../features/auth/components/AccountView";
import { requestAccount } from "../features/auth/services/auth-api.service";
import { toAccount } from "../features/auth/utils/account.adapter";
import { initialAccountTab } from "../features/auth/utils/account-tabs";
import { accountNotice } from "../features/auth/utils/auth.errors";
import { isOAuthProvider } from "../features/auth/utils/oauth";
import { GameTab } from "../features/player-characters/components/GameTab";
import { loadGameAccount, loadPlayerCharacters } from "../features/player-characters/services/game-account.service";
import { sourceCounts } from "../features/player-characters/utils/player-character.utils";

export const metadata: Metadata = {
  title: "Tu cuenta",
  alternates: { canonical: "/cuenta" },
  robots: { index: false, follow: false },
};

const LOGIN = "/ingresar?next=/cuenta";

/** Configuración de la cuenta (R25-R33). Exige sesión. */
export default async function CuentaPage({ searchParams }: PageProps<"/cuenta">) {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN);

  // El estado del UID se pide en paralelo: si falla, solo la pestaña "Juego" lo dice y deja reintentar.
  const [access, res, game, characters] = await Promise.all([
    getAccess(),
    requestAccount(token),
    loadGameAccount(token),
    loadPlayerCharacters(token),
  ]);
  if (access.status === "anonymous" || res.status === 401) redirect(LOGIN);
  if (access.status === "unavailable" || res.status !== 200) throw new ServiceUnavailableError();
  const account = toAccount(res.body);
  if (!account) throw new ServiceUnavailableError("Respuesta de /account desconocida.");

  const params = await searchParams;
  const vinculado = one(params.vinculado) ?? null;
  const confirmado = one(params.confirmado) ?? null;
  const error = one(params.error) ?? null;
  const notice = accountNotice({ vinculado, confirmado, error, proveedor: one(params.proveedor) ?? null });
  const confirmedWith = confirmado && isOAuthProvider(confirmado) ? confirmado : null;
  const initialTab = initialAccountTab({
    pestana: one(params.pestana) ?? null,
    fromProvider: Boolean(vinculado || confirmado || error),
  });

  return (
    <AccountView
      account={account}
      role={access.user.role}
      notice={notice}
      confirmedWith={confirmedWith}
      initialTab={initialTab}
      gameTab={
        <GameTab
          state={game.status === "ok" ? game.data : null}
          saved={characters.status === "ok" ? sourceCounts(characters.data) : null}
        />
      }
    />
  );
}
