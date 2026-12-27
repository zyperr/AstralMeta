"use client";

import { usePathname } from "next/navigation";
import { startTransition, useActionState } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { ADMIN_ROUTES } from "../utils/admin-routes";
import type { ConfirmCopy } from "./ConfirmDialog";
import { PanelLink, useLeaveGuard } from "./UnsavedChanges";
import "../styles/panel.css";

const LOGOUT_COPY: ConfirmCopy = {
  title: "¿Cerrar sesión?",
  description: "Vas a perder los cambios sin publicar.",
  confirmLabel: "Cerrar sesión",
  cancelLabel: "Cancelar",
};

interface LogoutResult {
  error: string | null;
}

interface PanelHeaderProps {
  /** La inyecta el layout para que admin no dependa de auth. */
  logoutAction: (previous: LogoutResult) => Promise<LogoutResult>;
}

export function PanelHeader({ logoutAction }: PanelHeaderProps) {
  const pathname = usePathname();
  const { confirmLeave } = useLeaveGuard();
  const [state, logout, pending] = useActionState(logoutAction, { error: null });

  const links = [
    {
      href: ADMIN_ROUTES.home,
      label: "Contenido",
      active: pathname === ADMIN_ROUTES.home || pathname.startsWith("/admin/personajes/"),
      prefetch: undefined,
    },
    {
      href: ADMIN_ROUTES.tierList(),
      label: "Tier list",
      active: pathname === ADMIN_ROUTES.tierList(),
      prefetch: false,
    },
  ];

  const onLogout = () => {
    if (pending) return;
    // Si el cierre falla la sesión sigue y el borrador debe seguir en pantalla.
    confirmLeave(() => startTransition(logout), { copy: LOGOUT_COPY, keepDraft: true });
  };

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center px-4 min-[701px]:gap-x-[22px]">
        <PanelLink
          href={ADMIN_ROUTES.home}
          className={`flex min-h-14 flex-1 items-center gap-[9px] font-display text-[1.05rem] font-semibold text-ivory min-[701px]:flex-none ${FOCUS_RING}`}
        >
          <span aria-hidden="true" className="size-[9px] shrink-0 rotate-45 bg-brass" />
          AstralMeta
        </PanelLink>
        <nav aria-label="Panel" className="order-3 flex w-full gap-1 min-[701px]:order-none min-[701px]:w-auto">
          {links.map(({ href, label, active, prefetch }) => (
            <PanelLink
              key={href}
              href={href}
              prefetch={prefetch}
              aria-current={active ? "page" : undefined}
              className={`grid min-h-[46px] flex-1 place-items-center border-b-2 px-3 min-[701px]:min-h-14 min-[701px]:flex-none ${
                active ? "border-brass text-ivory" : "border-transparent text-mute hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              {label}
            </PanelLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={onLogout}
          aria-disabled={pending}
          className={`min-h-11 px-2.5 text-mute hover:text-ivory min-[701px]:ml-auto ${FOCUS_RING}`}
        >
          {pending ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
        {state.error && (
          <p role="alert" className="order-last mb-3 basis-full border-l-2 border-(--admin-error) bg-hull-2 px-3 py-2.5 text-sm text-ivory">
            {state.error}
          </p>
        )}
      </div>
    </header>
  );
}
