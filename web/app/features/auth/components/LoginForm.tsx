"use client";

import Link from "next/link";
import { type FormEvent, useId, useState, useTransition } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { loginAction } from "../actions/auth.actions";
import { resendCodeAction, verifyEmailAction } from "../actions/registro.actions";
import { type Cooldown } from "../hooks/useCooldown";
import { useFocusOnChange } from "../hooks/useFocusOnChange";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import {
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  LINK_CLASS,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "../utils/auth.utils";
import {
  type NombreRechazado,
  localUsernameProblem,
  normalizeUsername,
  usernameSubmitError,
} from "../utils/registro.flow";
import { OkIcon, Spinner } from "./AuthIcons";
import { CodeStep } from "./CodeStep";
import { Notice } from "./Notice";
import { PasswordInput } from "./PasswordInput";
import { UsernameField } from "./UsernameField";

function formData(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/**
 * Email, contraseña y "Recordarme" (R19, R20). Si la cuenta no está verificada (R5), pasa al paso del
 * código acá mismo: la contraseña sigue en el estado del formulario y no viaja por la URL. Ahí se
 * elige el nombre, porque una cuenta pendiente no lo reserva (R6).
 */
export function LoginForm({ next }: { next: string | null }) {
  const id = useId();
  const errorId = `${id}-error`;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recordar, setRecordar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificar, setVerificar] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [username, setUsername] = useState("");
  const [rechazado, setRechazado] = useState<NombreRechazado | null>(null);
  const [nombreIntentado, setNombreIntentado] = useState(false);
  const availability = useUsernameAvailability(username);
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);
  const [pending, startTransition] = useTransition();
  const headingRef = useFocusOnChange<HTMLHeadingElement>(verificar);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Ingresá tu email y tu contraseña.");
      return;
    }
    startTransition(async () => {
      const fields: Record<string, string> = { email, password };
      if (recordar) fields.recordar = "on";
      if (next) fields.next = next;
      const result = await loginAction(formData(fields));
      if (!result) return;
      if (result.codigo === "email_no_verificado") {
        setError(null);
        setCodigo("");
        setVerificar(true);
        return;
      }
      setError(result.error);
    });
  }

  if (verificar) {
    return (
      <section aria-labelledby={`${id}-verificar`} className="flex min-w-0 flex-col gap-5">
        <div>
          <h2 id={`${id}-verificar`} ref={headingRef} tabIndex={-1} className={`font-display text-2xl font-semibold ${FOCUS_RING}`}>
            Verificá tu email
          </h2>
          <p className="mt-2 text-[15px] leading-normal text-soft">
            Tu cuenta todavía no está verificada. Ingresá el código que te enviamos a{" "}
            <b className="font-semibold break-all text-ivory">{email.trim()}</b> o pedí uno nuevo, y elegí tu
            nombre de usuario.
          </p>
        </div>
        <CodeStep
          codigo={codigo}
          onCodigoChange={setCodigo}
          cooldown={cooldown}
          onCooldown={setCooldown}
          validate={() => {
            setNombreIntentado(true);
            return localUsernameProblem(username);
          }}
          onSubmit={async () => {
            const result = await verifyEmailAction(
              formData({ email: email.trim(), codigo, password, username, ...(next ? { next } : {}) }),
            );
            if (result?.codigo !== "username_en_uso") return result;
            // El error va en el campo del nombre: el código sigue sirviendo.
            setRechazado({ nombre: normalizeUsername(username), motivo: result.error ?? "" });
          }}
          onResend={() => resendCodeAction(formData({ email: email.trim() }))}
          submitLabel="Verificar y entrar"
          pendingLabel="Verificando…"
        >
          <UsernameField
            id={`${id}-usuario`}
            value={username}
            onChange={setUsername}
            availability={availability}
            serverError={usernameSubmitError(username, nombreIntentado, rechazado)}
          />
        </CodeStep>
        <button type="button" onClick={() => setVerificar(false)} className={SECONDARY_BUTTON}>
          Usar otro email
        </button>
      </section>
    );
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-5">
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        Ingresar con tu email
      </h2>
      {error && (
        <Notice tone="error" id={errorId}>
          {error}
        </Notice>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-email`} className={LABEL_CLASS}>
          Email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-password`} className={LABEL_CLASS}>
          Contraseña
        </label>
        <PasswordInput
          id={`${id}-password`}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          invalid={Boolean(error)}
          describedBy={error ? errorId : undefined}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <label className="relative flex min-h-12 cursor-pointer items-center gap-2.5 text-sm font-medium text-soft">
          <input
            type="checkbox"
            name="recordar"
            checked={recordar}
            onChange={(event) => setRecordar(event.target.checked)}
            className={`peer size-5 shrink-0 cursor-pointer appearance-none rounded-xs border border-line-strong bg-void checked:border-brass checked:bg-brass ${FOCUS_RING}`}
          />
          <OkIcon className="pointer-events-none absolute left-0.5 size-4 text-void opacity-0 peer-checked:opacity-100" />
          Recordarme (30 días)
        </label>
        <Link href="/recuperar" className={`${LINK_CLASS} inline-flex min-h-12 items-center text-sm`}>
          Olvidé mi contraseña
        </Link>
      </div>
      <button type="submit" disabled={pending} aria-busy={pending} className={PRIMARY_BUTTON}>
        {pending && <Spinner />}
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
      <p className={`${HINT_CLASS} mt-2 border-t border-line pt-5 text-center`}>
        ¿Primera vez?{" "}
        <Link href="/registro" className={LINK_CLASS}>
          Creá tu cuenta
        </Link>
      </p>
    </form>
  );
}
