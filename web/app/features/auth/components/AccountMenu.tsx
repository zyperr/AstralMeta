"use client";

import { usePathname } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { GuardedLink, useLeaveGuard } from "../../../core/components/UnsavedChanges";
import { ROUTES } from "../../../core/utils/routes";
import type { LeaveCopy } from "../../../core/utils/leave-guard";
import { FOCUS_RING } from "../../../core/utils/ui";
import { logoutAction } from "../actions/auth.actions";
import type { SessionUser } from "../interfaces/auth.interface";
import { accountMenuItems, toSessionUser } from "../utils/account.adapter";
import { ChevronIcon, ShieldIcon, WarnIcon } from "./AuthIcons";
import { useSessionChangedOnDone } from "../hooks/useSessionChangedOnDone";
import { SESSION_CHANGED_EVENT } from "../utils/session-events";

type SessionState = { status: "loading" } | { status: "ready"; user: SessionUser | null };

const CHIP = `inline-flex min-h-11 items-center rounded-xs border border-line-strong px-3.5 text-sm font-semibold text-ivory transition-colors hover:border-brass sm:min-h-10 ${FOCUS_RING}`;

/** Sin descripción: el aviso dice lo que se pierde según la pantalla ("sin publicar" en el panel, "sin guardar" en el editor). */
export const LOGOUT_COPY: LeaveCopy = {
  title: "¿Cerrar sesión?",
  confirmLabel: "Cerrar sesión",
  cancelLabel: "Cancelar",
};

async function readSession(): Promise<SessionUser | null> {
  const res = await fetch("/api/auth/session", { cache: "no-store" });
  const body = (await res.json().catch(() => null)) as { usuario?: unknown } | null;
  return toSessionUser(body?.usuario);
}

/**
 * "Ingresar" o el menú de la cuenta en el encabezado (US-24). Lee la sesión desde el navegador para
 * que el layout no dependa de cookies y las páginas públicas sigan siendo estáticas.
 */
export function AccountMenu() {
  const pathname = usePathname();
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChange = () => setVersion((value) => value + 1);
    window.addEventListener(SESSION_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, onChange);
  }, []);

  useEffect(() => {
    let active = true;
    readSession()
      .then((user) => active && setSession({ status: "ready", user }))
      .catch(() => active && setSession({ status: "ready", user: null }));
    return () => {
      active = false;
    };
  }, [pathname, version]);

  if (session.status === "loading") {
    // Reserva el lugar para que el encabezado no salte al cargar.
    return <span aria-hidden="true" className="inline-block h-11 w-24 sm:h-10" />;
  }
  if (!session.user) {
    return (
      <GuardedLink href="/ingresar" aria-current={pathname === "/ingresar" ? "page" : undefined} className={`${CHIP} aria-[current=page]:border-brass aria-[current=page]:text-brass`}>
        Ingresar
      </GuardedLink>
    );
  }
  return (
    <>
      {/* En escritorio el enlace va a la vista; en móvil vive en el menú de la cuenta. */}
      <GuardedLink
        href={ROUTES.misPersonajes}
        aria-current={pathname === ROUTES.misPersonajes || pathname.startsWith(`${ROUTES.misPersonajes}/`) ? "page" : undefined}
        className={`relative hidden min-h-10 items-center px-2 text-sm font-medium whitespace-nowrap text-mute hover:text-ivory aria-[current=page]:text-ivory aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-2 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-brass md:inline-flex ${FOCUS_RING}`}
      >
        Mis personajes
      </GuardedLink>
      <UserMenu user={session.user} pathname={pathname} />
    </>
  );
}

/** Botón y menú de la cuenta; el administrador se distingue con fondo latón suave, escudo y la etiqueta "Admin". */
export function UserMenu({ user, pathname }: { user: SessionUser; pathname: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(logoutAction, { error: null });
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const name = user.username ?? user.email;
  const isAdmin = user.role === "admin";
  const { confirmLeave, hasUnsaved } = useLeaveGuard();
  // Cerrar sesión desde una página que no cambia de ruta (p. ej. `/`) deja el encabezado viejo (B-007).
  useSessionChangedOnDone(pending);

  // Se cierra al navegar.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    // La confirmación de salida se abre encima del menú: si se cerrara, se perderían el foco al
    // cancelar y el error si no se pudo cerrar la sesión.
    const inDialog = (event: Event) => event.target instanceof Element && event.target.closest("dialog") !== null;
    const onPointer = (event: PointerEvent) => {
      if (!inDialog(event) && !rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || inDialog(event)) return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const itemClass = `flex min-h-11 w-full items-center px-3 text-left text-sm text-ivory hover:bg-void/60 hover:text-brass ${FOCUS_RING}`;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onClick={() => setOpen((value) => !value)}
        className={`${CHIP} gap-2 pr-2.5 ${
          isAdmin ? "max-w-[12rem] border-brass/70 bg-brass/15 hover:bg-brass/25" : "max-w-[11rem]"
        }`}
      >
        {isAdmin ? (
          <>
            <ShieldIcon className="size-4 text-brass" />
            <span className="shrink-0 text-xs font-semibold text-brass">Admin</span>
            <span className="sr-only">,</span>
            <span aria-hidden="true" className="h-4 w-px shrink-0 bg-brass/50 max-sm:hidden" />
          </>
        ) : (
          <span aria-hidden="true" className="size-[7px] shrink-0 rotate-45 bg-brass" />
        )}
        {/* En móvil el administrador muestra solo escudo y "Admin"; el nombre sigue en el nombre accesible y el correo en el menú. */}
        <span className={`min-w-0 truncate ${isAdmin ? "max-sm:sr-only" : ""}`}>{name}</span>
        {user.borradoProgramadoPara && <WarnIcon className="size-3.5 text-error" />}
        <span className="sr-only">
          : menú de la cuenta{user.borradoProgramadoPara ? " (borrado programado)" : ""}
        </span>
        <ChevronIcon direction="down" className="size-3 text-mute" />
      </button>
      {open && (
        <div
          id={`${id}-menu`}
          className="absolute top-full right-0 z-50 mt-2 w-60 border border-line-strong bg-hull-2 p-1.5"
        >
          <p className="truncate border-b border-line px-3 pt-1.5 pb-2 text-xs text-mute">{user.email}</p>
          {user.borradoProgramadoPara && (
            <p className="flex gap-2 border-b border-line px-3 py-2 text-xs leading-normal text-soft">
              <WarnIcon className="mt-0.5 size-3.5 text-error" />
              <span>Tu cuenta tiene el borrado programado. Podés cancelarlo en Mi cuenta.</span>
            </p>
          )}
          <ul className="mt-1 flex flex-col">
            {accountMenuItems(user).map((item) =>
              item.kind === "link" ? (
                <li key={item.href}>
                  <GuardedLink
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={`${itemClass} aria-[current=page]:text-brass`}
                  >
                    {item.label}
                  </GuardedLink>
                </li>
              ) : (
                <li key="logout" className="mt-1 border-t border-line pt-1">
                  <form
                    action={formAction}
                    onSubmit={(event) => {
                      if (pending || !hasUnsaved()) return;
                      // Si el cierre falla la sesión sigue y el borrador debe seguir en pantalla.
                      event.preventDefault();
                      confirmLeave(() => startTransition(formAction), { copy: LOGOUT_COPY, keepDraft: true });
                    }}
                  >
                    <button type="submit" disabled={pending} className={itemClass}>
                      {pending ? "Cerrando sesión…" : item.label}
                    </button>
                  </form>
                </li>
              ),
            )}
          </ul>
          {state.error && (
            <p role="alert" className="px-3 py-2 text-xs text-ivory">
              {state.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
