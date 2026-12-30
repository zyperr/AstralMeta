import type { OAuthMode, OAuthProvider } from "../interfaces/auth.interface";
import { PROVIDER_BUTTON } from "../utils/auth.utils";
import { ChevronIcon, ProviderIcon } from "./AuthIcons";

const LABEL: Record<OAuthProvider, string> = { google: "Google", discord: "Discord" };

/** URL del route handler que empieza el flujo con el proveedor (no es una página: enlace normal). */
export const oauthStartHref = (provider: OAuthProvider, modo: OAuthMode = "ingresar") =>
  `/api/auth/oauth/${provider}/start${modo === "ingresar" ? "" : `?modo=${modo}`}`;

/** Google y Discord, grandes y primero (dirección 02). */
export function ProviderButtons() {
  return (
    <ul className="flex flex-col gap-3">
      {(["google", "discord"] as const).map((provider) => (
        <li key={provider}>
          {/* <a> y no <Link>: es un route handler que redirige al proveedor. */}
          <a href={oauthStartHref(provider)} className={PROVIDER_BUTTON}>
            <ProviderIcon provider={provider} />
            Continuar con {LABEL[provider]}
            <ChevronIcon className="ml-auto size-4 text-mute" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function OrSeparator({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-3 text-[13px] font-medium text-mute before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
      {children}
    </p>
  );
}
