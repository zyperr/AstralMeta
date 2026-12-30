"use client";

import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import type { Role } from "../../../core/utils/access";
import {
  changePasswordAction,
  removeIdentityAction,
  removePasswordAction,
  requestPasswordCodeAction,
} from "../actions/cuenta.actions";
import { type Cooldown, startCooldown, useCooldown } from "../hooks/useCooldown";
import type { Account, ActionResult, OAuthProvider } from "../interfaces/auth.interface";
import { HINT_CLASS, INPUT_CLASS, LABEL_CLASS, SECONDARY_BUTTON } from "../utils/auth.utils";
import { passwordProblem, sanitizeCode } from "../utils/registro.flow";
import { KeyIcon, ProviderIcon, Spinner } from "./AuthIcons";
import { DeleteAccountZone } from "./DeleteAccountZone";
import { FieldMessage, Notice } from "./Notice";
import { PasswordInput } from "./PasswordInput";
import { oauthStartHref } from "./ProviderButtons";

const NAMES: Record<OAuthProvider, string> = { google: "Google", discord: "Discord" };
const SMALL_BUTTON = `${SECONDARY_BUTTON} w-auto! shrink-0`;

function MethodRow({ icon, title, status, action }: { icon: ReactNode; title: string; status: ReactNode; action: ReactNode }) {
  return (
    <li className="flex items-center gap-3 border border-line bg-hull p-3 sm:p-4">
      {icon}
      <p className="min-w-0 flex-1 text-[15px] leading-tight font-semibold">
        {title}
        <span className="mt-1 block text-[13px] font-normal">{status}</span>
      </p>
      {action}
    </li>
  );
}

interface SecurityTabProps {
  account: Account;
  role: Role;
  confirmedWith: OAuthProvider | null;
}

/** Métodos de acceso (R26, R27), contraseña (R28) y, separado al final, el borrado (R29-R33). */
export function SecurityTab({ account, role, confirmedWith }: SecurityTabProps) {
  const isAdmin = role === "admin";
  const [methodsError, setMethodsError] = useState<string | null>(null);
  const [removing, startRemoving] = useTransition();
  const [removingWhat, setRemovingWhat] = useState<string | null>(null);

  function remove(what: string, run: () => Promise<ActionResult>) {
    setRemovingWhat(what);
    startRemoving(async () => {
      const result = await run();
      setMethodsError(result.ok ? null : result.error);
      setRemovingWhat(null);
    });
  }

  const removeLabel = (what: string, label: string) => (
    <>
      {removing && removingWhat === what && <Spinner />}
      Quitar<span className="sr-only"> {label}</span>
    </>
  );

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="seguridad-metodos" className="flex flex-col gap-5">
        <div>
          <h2 id="seguridad-metodos" className="font-display text-xl font-semibold">
            Métodos de acceso
          </h2>
          <p className={`${HINT_CLASS} mt-1`}>Podés tener varios. Siempre tiene que quedar al menos uno.</p>
        </div>
        {methodsError && <Notice tone="error">{methodsError}</Notice>}
        <ul className="flex flex-col gap-3">
          <MethodRow
            icon={<KeyIcon className="size-[22px] text-mute" />}
            title="Contraseña"
            status={
              account.hasPassword ? (
                <span className="text-mute">Activa</span>
              ) : (
                <span className="text-faint">Sin contraseña</span>
              )
            }
            action={
              account.hasPassword && !isAdmin ? (
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => remove("password", removePasswordAction)}
                  className={SMALL_BUTTON}
                >
                  {removeLabel("password", "la contraseña")}
                </button>
              ) : null
            }
          />
          {(["google", "discord"] as const).map((provider) => {
            const linked = account.providers.includes(provider);
            return (
              <MethodRow
                key={provider}
                icon={<ProviderIcon provider={provider} />}
                title={NAMES[provider]}
                status={
                  linked ? (
                    <span className="text-mute">Vinculado</span>
                  ) : (
                    <span className="text-faint">Sin vincular</span>
                  )
                }
                action={
                  linked ? (
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() =>
                        remove(provider, () => {
                          const data = new FormData();
                          data.set("provider", provider);
                          return removeIdentityAction(data);
                        })
                      }
                      className={SMALL_BUTTON}
                    >
                      {removeLabel(provider, NAMES[provider])}
                    </button>
                  ) : isAdmin ? null : (
                    <a href={oauthStartHref(provider, "vincular")} className={SMALL_BUTTON}>
                      Vincular<span className="sr-only"> {NAMES[provider]}</span>
                    </a>
                  )
                }
              />
            );
          })}
        </ul>
        {isAdmin && (
          <p className={HINT_CLASS}>Las cuentas de administrador ingresan solo con email y contraseña.</p>
        )}
      </section>

      <PasswordSection hasPassword={account.hasPassword} />

      <DeleteAccountZone account={account} isAdmin={isAdmin} confirmedWith={confirmedWith} />
    </div>
  );
}

/** Cambiar la contraseña con la actual, o crearla con un código si la cuenta no tenía (R28). */
function PasswordSection({ hasPassword }: { hasPassword: boolean }) {
  const [actual, setActual] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);
  const [pending, startTransition] = useTransition();
  const [sending, startSending] = useTransition();
  const left = useCooldown(cooldown);
  const problem = passwordProblem(nueva);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (problem) {
      setError(problem);
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      if (hasPassword) data.set("actual", actual);
      else data.set("codigo", codigo);
      data.set("nueva", nueva);
      const result = await changePasswordAction(data);
      if (result.ok) {
        setError(null);
        setSaved(true);
        setActual("");
        setCodigo("");
        setNueva("");
      } else {
        setSaved(false);
        setError(result.error);
      }
    });
  }

  function sendCode() {
    startSending(async () => {
      const result = await requestPasswordCodeAction();
      if (result.ok) {
        setCodeSent(true);
        setError(null);
        setCooldown(startCooldown());
      } else {
        setError(result.error);
        if (result.retryAfter) setCooldown(startCooldown(result.retryAfter));
      }
    });
  }

  return (
    <section aria-labelledby="seguridad-contrasena" className="flex flex-col gap-5">
      <div>
        <h2 id="seguridad-contrasena" className="font-display text-xl font-semibold">
          {hasPassword ? "Cambiar contraseña" : "Crear una contraseña"}
        </h2>
        <p className={`${HINT_CLASS} mt-1`}>
          {hasPassword
            ? "Se cierran tus otras sesiones; esta sigue abierta."
            : "Te mandamos un código al email de tu cuenta para confirmar que sos vos."}
        </p>
      </div>
      {saved && <Notice tone="ok">Guardamos tu contraseña nueva. Cerramos tus otras sesiones.</Notice>}
      {error && (
        <Notice tone="error" id="contrasena-error">
          {error}
        </Notice>
      )}
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {hasPassword ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contrasena-actual" className={LABEL_CLASS}>
              Contraseña actual
            </label>
            <PasswordInput
              id="contrasena-actual"
              name="actual"
              autoComplete="current-password"
              value={actual}
              onChange={setActual}
              invalid={Boolean(error)}
              describedBy={error ? "contrasena-error" : undefined}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <button
              type="button"
              onClick={sendCode}
              disabled={sending || left > 0}
              className={`${SECONDARY_BUTTON} sm:w-auto sm:self-start`}
            >
              {sending && <Spinner />}
              {sending
                ? "Enviando…"
                : left > 0
                  ? `Pedir otro código en ${left} s`
                  : codeSent
                    ? "Pedir otro código"
                    : "Enviarme un código"}
            </button>
            {codeSent && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="contrasena-codigo" className={LABEL_CLASS}>
                  Código de 6 dígitos
                </label>
                <input
                  id="contrasena-codigo"
                  name="codigo"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(event) => setCodigo(sanitizeCode(event.target.value))}
                  aria-describedby="contrasena-codigo-ayuda"
                  className={`${INPUT_CLASS} font-mono tracking-[0.4em]`}
                />
                <p id="contrasena-codigo-ayuda" className={HINT_CLASS}>
                  Revisá tu email. Vence en 15 minutos.
                </p>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="contrasena-nueva" className={LABEL_CLASS}>
            Contraseña nueva
          </label>
          <PasswordInput
            id="contrasena-nueva"
            name="nueva"
            autoComplete="new-password"
            value={nueva}
            onChange={setNueva}
            describedBy="contrasena-nueva-ayuda"
          />
          <div id="contrasena-nueva-ayuda" aria-live="polite">
            <FieldMessage tone={problem ? "info" : "ok"}>
              {problem ? (nueva ? problem : "Mínimo 12 caracteres.") : "La contraseña cumple el largo."}
            </FieldMessage>
          </div>
        </div>
        <button
          type="submit"
          disabled={pending || (!hasPassword && !codeSent)}
          aria-busy={pending}
          className={`${SECONDARY_BUTTON} sm:w-auto sm:self-start`}
        >
          {pending && <Spinner />}
          {pending ? "Guardando…" : hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </button>
      </form>
    </section>
  );
}
