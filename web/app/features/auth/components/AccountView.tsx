"use client";

import { type KeyboardEvent, type ReactNode, useRef, useState, useTransition } from "react";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import type { Role } from "../../../core/utils/access";
import { FOCUS_RING } from "../../../core/utils/ui";
import { cancelDeletionAction } from "../actions/cuenta.actions";
import { ACCOUNT_TABS, type AccountTab, nextTabIndex } from "../utils/account-tabs";
import type { Account, OAuthProvider } from "../interfaces/auth.interface";
import { type Notice as NoticeData, formatDate } from "../utils/auth.errors";
import { notifySessionChanged } from "../utils/session-events";
import { PRIMARY_BUTTON } from "../utils/auth.utils";
import { Spinner } from "./AuthIcons";
import { Notice } from "./Notice";
import { ProfileTab } from "./ProfileTab";
import { SecurityTab } from "./SecurityTab";

export type { AccountTab };

interface AccountViewProps {
  account: Account;
  role: Role;
  notice: NoticeData | null;
  /** Proveedor con el que se volvió a ingresar recién (`?confirmado=`), para borrar la cuenta. */
  confirmedWith: OAuthProvider | null;
  initialTab: AccountTab;
  /** Contenido de la pestaña "Juego". Lo arma la página (la feature de personajes no se importa acá). */
  gameTab: ReactNode;
}

/** Aviso de gracia (R31): mientras haya un borrado programado se puede cancelar. */
function GraceBanner({ date }: { date: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dia = formatDate(date);

  return (
    <section
      aria-labelledby="gracia-titulo"
      className="flex flex-col gap-4 border border-l-2 border-line-strong border-l-error bg-hull-2 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p id="gracia-titulo" className="text-sm leading-normal text-ivory">
        <b className="font-semibold">
          Tu cuenta se borra el <span className="font-mono">{dia ?? "final del plazo"}</span>.
        </b>{" "}
        Hasta esa fecha podés cancelarlo.
      </p>
      <div className="flex flex-col gap-2 sm:w-56 sm:shrink-0">
        <button
          type="button"
          disabled={pending}
          aria-busy={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await cancelDeletionAction();
              setError(result.ok ? null : result.error);
              // El encabezado deja de mostrar el aviso de borrado programado (B-007).
              if (result.ok) notifySessionChanged();
            })
          }
          className={PRIMARY_BUTTON}
        >
          {pending && <Spinner />}
          {pending ? "Cancelando…" : "Cancelar borrado"}
        </button>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </section>
  );
}

/** `/cuenta` en pestañas (dirección 02): Perfil, Seguridad (con el borrado al final, L22) y Juego (US-16). */
export function AccountView({ account, role, notice, confirmedWith, initialTab, gameTab }: AccountViewProps) {
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const tabRefs = useRef<Record<AccountTab, HTMLButtonElement | null>>({ perfil: null, seguridad: null, juego: null });

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = ACCOUNT_TABS.findIndex((item) => item.id === tab);
    const nextIndex = nextTabIndex(event.key, index, ACCOUNT_TABS.length);
    if (nextIndex === null) return;
    event.preventDefault();
    const next = ACCOUNT_TABS[nextIndex].id;
    setTab(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto w-full max-w-2xl min-w-0 flex-1 px-4 pt-8 pb-16 sm:pt-12">
        <header className={PAGE_HEADER_CLASS}>
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.8rem,6vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
              Tu cuenta
            </h1>
            <p className="mt-2 text-[15px] break-all text-soft">
              {account.username ? `${account.username} · ` : ""}
              {account.email}
            </p>
          </div>
        </header>

        <div className="mt-6 flex flex-col gap-5">
          {account.deletionDate && <GraceBanner date={account.deletionDate} />}
          {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        </div>

        <div
          role="tablist"
          aria-label="Secciones de la cuenta"
          className="mt-6 flex border-b border-line"
        >
          {ACCOUNT_TABS.map(({ id, label }) => (
            <button
              key={id}
              ref={(element) => {
                tabRefs.current[id] = element;
              }}
              id={`pestana-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={onTabKey}
              className={`-mb-px min-h-12 flex-1 border-b-2 text-sm font-semibold transition-colors sm:flex-none sm:px-8 ${
                tab === id ? "border-brass text-ivory" : "border-transparent text-mute hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          id="panel-perfil"
          role="tabpanel"
          aria-labelledby="pestana-perfil"
          hidden={tab !== "perfil"}
          className="pt-6"
        >
          <ProfileTab account={account} />
        </div>
        <div
          id="panel-seguridad"
          role="tabpanel"
          aria-labelledby="pestana-seguridad"
          hidden={tab !== "seguridad"}
          className="pt-6"
        >
          <SecurityTab account={account} role={role} confirmedWith={confirmedWith} />
        </div>
        <div
          id="panel-juego"
          role="tabpanel"
          aria-labelledby="pestana-juego"
          hidden={tab !== "juego"}
          className="pt-6"
        >
          {gameTab}
        </div>
      </main>
    </div>
  );
}
