"use client";

import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { deleteAccountAction } from "../actions/cuenta.actions";
import type { Account, OAuthProvider } from "../interfaces/auth.interface";
import { needsProviderConfirmation } from "../utils/account.adapter";
import { DANGER_BUTTON, HINT_CLASS, INPUT_CLASS, LABEL_CLASS, SECONDARY_BUTTON } from "../utils/auth.utils";
import { OkIcon, ProviderIcon, Spinner, WarnIcon } from "./AuthIcons";
import { Notice } from "./Notice";
import { PasswordInput } from "./PasswordInput";
import { oauthStartHref } from "./ProviderButtons";

const NAMES: Record<OAuthProvider, string> = { google: "Google", discord: "Discord" };

interface DeleteAccountZoneProps {
  account: Account;
  isAdmin: boolean;
  confirmedWith: OAuthProvider | null;
}

/**
 * Zona separada al final de "Seguridad" (L22). Pide confirmar la identidad (contraseña, o volver a
 * ingresar con el proveedor si la cuenta no tiene) y escribir el nombre de usuario (R29).
 */
export function DeleteAccountZone({ account, isAdmin, confirmedWith }: DeleteAccountZoneProps) {
  // Cerrada al volver del proveedor: la confirmación también sirve para vincular o quitar métodos (B-004).
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [pending, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);

  useEffect(() => {
    if (open && !wasOpen.current) panelRef.current?.querySelector<HTMLElement>("input, a")?.focus();
    wasOpen.current = open;
  }, [open]);

  const matches = account.username !== null && username.trim().toLowerCase() === account.username;
  const showReauth = needsProviderConfirmation(account, needsReauth);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!matches) {
      setError("El nombre de usuario no coincide.");
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      data.set("username", username);
      if (account.hasPassword) data.set("password", password);
      const result = await deleteAccountAction(data);
      if (!result || result.ok) return;
      setError(result.error);
      if (result.codigo === "reautenticacion_requerida") setNeedsReauth(true);
    });
  }

  return (
    <section aria-labelledby="borrar-titulo" className="mt-6 flex flex-col gap-5 border-t-2 border-error/50 pt-8">
      <div>
        <h2 id="borrar-titulo" className="flex items-center gap-2 font-display text-xl font-semibold">
          <WarnIcon className="size-5 text-error" />
          Borrar cuenta
        </h2>
        <p className="mt-2 text-[15px] leading-normal text-soft">
          Tu cuenta se borra 14 días después de confirmar. Se cierran todas tus sesiones y te llega un email con la
          fecha. Si ingresás antes, podés cancelarlo.
        </p>
      </div>

      {isAdmin ? (
        <p className={HINT_CLASS}>Las cuentas de administrador no se pueden borrar desde la web.</p>
      ) : account.deletionDate ? (
        <p className={HINT_CLASS}>Ya pediste borrar tu cuenta. Podés cancelarlo con el aviso de arriba.</p>
      ) : !open ? (
        <button
          type="button"
          aria-expanded={false}
          aria-controls="borrar-panel"
          onClick={() => setOpen(true)}
          className={`${DANGER_BUTTON} sm:w-auto sm:self-start`}
        >
          <WarnIcon className="size-[18px] text-error" />
          Borrar cuenta
        </button>
      ) : (
        <div id="borrar-panel" ref={panelRef} className="flex flex-col gap-5 border border-line-strong bg-hull p-4 sm:p-5">
          {error && (
            <Notice tone="error" id="borrar-error">
              {error}
            </Notice>
          )}

          {!account.hasPassword && !showReauth && (
            <p className="flex items-center gap-3 border border-line bg-hull-2 p-3 text-[15px] font-semibold">
              {confirmedWith && <ProviderIcon provider={confirmedWith} />}
              <span className="flex-1">
                Identidad confirmada
                <span className="block text-[13px] font-normal text-mute">
                  {confirmedWith ? `Volviste a ingresar con ${NAMES[confirmedWith]}. ` : ""}Vale 10 minutos.
                </span>
              </span>
              <OkIcon className="size-5 text-brass" />
            </p>
          )}

          {showReauth && (
            <div className="flex flex-col gap-3">
              <p className={HINT_CLASS}>
                Tu cuenta no tiene contraseña: para confirmar que sos vos, volvé a ingresar con Google o Discord.
              </p>
              {account.providers.map((provider) => (
                <a key={provider} href={oauthStartHref(provider, "confirmar")} className={SECONDARY_BUTTON}>
                  <ProviderIcon provider={provider} className="size-5" />
                  Confirmar con {NAMES[provider]}
                </a>
              ))}
            </div>
          )}

          <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-5">
            {account.hasPassword && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="borrar-password" className={LABEL_CLASS}>
                  Tu contraseña
                </label>
                <PasswordInput
                  id="borrar-password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={setPassword}
                  invalid={Boolean(error)}
                  describedBy={error ? "borrar-error" : undefined}
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="borrar-usuario" className={LABEL_CLASS}>
                <span>
                  Escribí <span className="font-mono text-brass">{account.username}</span> para confirmar
                </span>
              </label>
              <input
                id="borrar-usuario"
                name="username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                aria-invalid={(Boolean(error) && !matches) || undefined}
                className={INPUT_CLASS}
              />
            </div>
            <button type="submit" disabled={pending || !matches} aria-busy={pending} className={DANGER_BUTTON}>
              {pending ? <Spinner /> : <WarnIcon className="size-[18px] text-error" />}
              {pending ? "Programando el borrado…" : "Borrar mi cuenta"}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setError(null);
            }}
            className={`${SECONDARY_BUTTON} mt-3`}
          >
            No borrar
          </button>
        </div>
      )}
    </section>
  );
}
