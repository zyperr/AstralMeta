"use client";

import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { completeOAuthAction } from "../actions/registro.actions";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import type { OAuthProvider } from "../interfaces/auth.interface";
import { HINT_CLASS, LINK_CLASS, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../utils/auth.utils";
import { localUsernameProblem } from "../utils/registro.flow";
import { ActionDock } from "./ActionDock";
import { Spinner } from "./AuthIcons";
import { Notice } from "./Notice";
import { UsernameField } from "./UsernameField";

const NAMES: Record<OAuthProvider, string> = { google: "Google", discord: "Discord" };

/** Último paso tras el primer ingreso con Google o Discord (R17): elegir el nombre de usuario. */
export function ChooseUsernameForm({ provider }: { provider: OAuthProvider | null }) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const availability = useUsernameAvailability(username);
  const nombre = provider ? NAMES[provider] : "el proveedor";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = localUsernameProblem(username);
    if (problem || availability.estado === "tomado") {
      setError(problem ?? (availability.estado === "tomado" ? availability.motivo : null));
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      data.set("username", username);
      const result = await completeOAuthAction(data);
      if (!result || result.ok) return;
      if (result.codigo === "oauth_invalido" || result.codigo === "email_existente") {
        setClosed(result.error);
        return;
      }
      setError(result.error);
    });
  }

  if (closed) {
    return (
      <div className="mt-6 flex flex-col gap-5">
        <Notice tone="error">{closed}</Notice>
        <Link href="/ingresar" className={PRIMARY_BUTTON}>
          Ir a ingresar
        </Link>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="mt-6 flex min-w-0 flex-col gap-5">
      <UsernameField
        id="oauth-usuario"
        value={username}
        onChange={(value) => {
          setUsername(value);
          setError(null);
        }}
        availability={availability}
        serverError={error}
      />
      <p className={`${HINT_CLASS} border-t border-line pt-5`}>
        De {nombre} solo guardamos tu email y su identificador. Tenés 15 minutos para terminar; si se vence,
        volvé a ingresar con {nombre}.
      </p>
      <ActionDock>
        <button type="submit" disabled={pending} aria-busy={pending} className={PRIMARY_BUTTON}>
          {pending && <Spinner />}
          {pending ? "Creando cuenta…" : "Crear cuenta"}
        </button>
        <Link href="/ingresar" className={`${SECONDARY_BUTTON} sm:hidden`}>
          Cancelar
        </Link>
        <p className={`${HINT_CLASS} hidden text-center sm:block`}>
          <Link href="/ingresar" className={LINK_CLASS}>
            Cancelar
          </Link>
        </p>
      </ActionDock>
    </form>
  );
}
