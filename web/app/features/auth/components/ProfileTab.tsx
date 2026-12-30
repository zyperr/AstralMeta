"use client";

import { type FormEvent, useState, useTransition } from "react";
import { changeUsernameAction } from "../actions/cuenta.actions";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import type { Account } from "../interfaces/auth.interface";
import { formatDate } from "../utils/auth.errors";
import { HINT_CLASS, PRIMARY_BUTTON } from "../utils/auth.utils";
import { localUsernameProblem, normalizeUsername } from "../utils/registro.flow";
import { SESSION_CHANGED_EVENT } from "../utils/session-events";
import { Spinner } from "./AuthIcons";
import { Notice } from "./Notice";
import { UsernameField } from "./UsernameField";


/** Email y nombre de usuario (R25), con el cambio de nombre cada 30 días (R10). */
export function ProfileTab({ account }: { account: Account }) {
  const [username, setUsername] = useState(account.username ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const availability = useUsernameAvailability(username, account.username);
  const lockedUntil = formatDate(account.usernameLockedUntil);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem =
      localUsernameProblem(username) ??
      (availability.estado === "tomado" ? availability.motivo : null) ??
      (availability.estado === "actual" ? "Ese ya es tu nombre de usuario." : null);
    if (problem) {
      setError(problem);
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      data.set("username", username);
      const result = await changeUsernameAction(data);
      if (result.ok) {
        setError(null);
        setSaved(`Tu nombre de usuario ahora es ${normalizeUsername(username)}.`);
        window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
      } else {
        setSaved(null);
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt className="text-sm font-semibold text-soft">Email</dt>
          <dd className="break-all text-ivory">{account.email}</dd>
          <dd className={HINT_CLASS}>Por ahora no se puede cambiar.</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-sm font-semibold text-soft">Nombre de usuario</dt>
          <dd className="font-mono text-ivory">{account.username ?? "Sin elegir"}</dd>
        </div>
      </dl>

      <section aria-labelledby="perfil-nombre" className="flex flex-col gap-5">
        <h2 id="perfil-nombre" className="font-display text-xl font-semibold">
          {account.username ? "Cambiar el nombre de usuario" : "Elegir un nombre de usuario"}
        </h2>
        {saved && <Notice tone="ok">{saved}</Notice>}
        {lockedUntil ? (
          <Notice tone="info">
            Podés volver a cambiar el nombre de usuario a partir del {lockedUntil}.
          </Notice>
        ) : (
          <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-5">
            <UsernameField
              id="perfil-usuario"
              value={username}
              onChange={(value) => {
                setUsername(value);
                setError(null);
                setSaved(null);
              }}
              availability={availability}
              serverError={error}
            />
            <p className={HINT_CLASS}>
              Lo podés cambiar una vez cada 30 días. El nombre anterior queda libre para otra persona.
            </p>
            <button type="submit" disabled={pending} aria-busy={pending} className={`${PRIMARY_BUTTON} sm:w-auto sm:self-start`}>
              {pending && <Spinner />}
              {pending ? "Guardando…" : "Guardar nombre"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
