"use client";

import Link from "next/link";
import { type FormEvent, useMemo, useReducer, useState, useTransition } from "react";
import { registerAction, resendCodeAction, verifyEmailAction } from "../actions/registro.actions";
import { useFocusOnChange } from "../hooks/useFocusOnChange";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import {
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  LINK_CLASS,
  PRIMARY_BUTTON,
  STEP_HEADING_CLASS,
} from "../utils/auth.utils";
import {
  INITIAL_REGISTRO,
  type NombreRechazado,
  RESEND_COOLDOWN_SECONDS,
  canContinue,
  localUsernameProblem,
  looksLikeEmail,
  normalizeUsername,
  passwordProblem,
  registroReducer,
  usernameSubmitError,
} from "../utils/registro.flow";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { ActionDock } from "./ActionDock";
import { Spinner } from "./AuthIcons";
import { AuthScreen, StepBar, StepIntro } from "./AuthScreen";
import { CodeStep } from "./CodeStep";
import { FieldMessage, Notice } from "./Notice";
import { PasswordInput } from "./PasswordInput";
import { PasswordRules } from "./PasswordRules";
import { OrSeparator, ProviderButtons } from "./ProviderButtons";
import { UsernameField } from "./UsernameField";

function formData(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/**
 * Registro en una página con dos pasos (R1-R7, R11). La contraseña queda solo en el estado de este
 * componente entre pasos: nunca en una cookie, en el almacenamiento ni en la URL.
 */
export function RegistroFlow() {
  const [state, dispatch] = useReducer(registroReducer, INITIAL_REGISTRO);
  const [espera, setEspera] = useState(RESEND_COOLDOWN_SECONDS);
  const [error, setError] = useState<string | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  // Paso 2: el nombre se reserva al verificar; si lo tomaron, se elige otro ahí mismo.
  const [rechazado, setRechazado] = useState<NombreRechazado | null>(null);
  const [nombreIntentado, setNombreIntentado] = useState(false);
  const [pending, startTransition] = useTransition();
  const availability = useUsernameAvailability(state.username);
  const headingRef = useFocusOnChange<HTMLHeadingElement>(state.paso);
  const cooldown = useMemo(
    () => (state.enviadoEn === null ? null : { startedAt: state.enviadoEn, seconds: espera }),
    [state.enviadoEn, espera],
  );

  const emailProblem = looksLikeEmail(state.email) ? null : "Escribí un email válido.";
  const pwProblem = passwordProblem(state.password);

  function submitDatos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canContinue(state, availability)) {
      setShowProblems(true);
      setError("Revisá los datos marcados.");
      return;
    }
    startTransition(async () => {
      const result = await registerAction(
        formData({ email: state.email, username: state.username, password: state.password }),
      );
      if (result.ok) {
        setError(null);
        setRechazado(null);
        setNombreIntentado(false);
        setEspera(RESEND_COOLDOWN_SECONDS);
        dispatch({ type: "enviado", en: Date.now() });
      } else {
        setError(result.error);
      }
    });
  }

  const bar =
    state.paso === 1 ? (
      <StepBar back={{ label: "Volver", href: "/ingresar" }} step={{ current: 1, total: 2 }} />
    ) : (
      <StepBar back={{ label: "Paso 1", onClick: () => dispatch({ type: "volver" }) }} step={{ current: 2, total: 2 }} />
    );

  return (
    <AuthScreen bar={bar}>
      {state.paso === 1 ? (
        <>
          <header className={PAGE_HEADER_CLASS}>
            <div>
              <h1 ref={headingRef} tabIndex={-1} className={STEP_HEADING_CLASS}>
                Creá tu cuenta
              </h1>
              <StepIntro>Usá Google o Discord, o registrate con tu email y confirmalo con un código.</StepIntro>
            </div>
          </header>
          <div className="mt-6 flex flex-col gap-5">
            <ProviderButtons />
            <OrSeparator>o con tu email</OrSeparator>
          </div>
          <form method="post" onSubmit={submitDatos} noValidate className="mt-5 flex min-w-0 flex-col gap-5">
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="registro-email" className={LABEL_CLASS}>
                Email
              </label>
              <input
                id="registro-email"
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={state.email}
                onChange={(event) => dispatch({ type: "campo", campo: "email", valor: event.target.value })}
                aria-invalid={(showProblems && Boolean(emailProblem)) || undefined}
                aria-describedby={showProblems && emailProblem ? "registro-email-error" : undefined}
                className={INPUT_CLASS}
              />
              {showProblems && emailProblem && (
                <FieldMessage tone="error" id="registro-email-error">
                  {emailProblem}
                </FieldMessage>
              )}
            </div>
            <UsernameField
              id="registro-usuario"
              value={state.username}
              onChange={(valor) => dispatch({ type: "campo", campo: "username", valor })}
              availability={availability}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="registro-password" className={LABEL_CLASS}>
                Contraseña
              </label>
              <PasswordInput
                id="registro-password"
                name="password"
                autoComplete="new-password"
                value={state.password}
                onChange={(valor) => dispatch({ type: "campo", campo: "password", valor })}
                invalid={showProblems && Boolean(pwProblem)}
                describedBy="registro-password-ayuda"
              />
              <PasswordRules id="registro-password-ayuda" password={state.password} showProblems={showProblems} />
            </div>
            <ActionDock>
              <button type="submit" disabled={pending} aria-busy={pending} className={PRIMARY_BUTTON}>
                {pending && <Spinner />}
                {pending ? "Enviando código…" : "Continuar"}
              </button>
              <p className={`${HINT_CLASS} text-center`}>
                ¿Ya tenés cuenta?{" "}
                <Link href="/ingresar" className={LINK_CLASS}>
                  Ingresá
                </Link>
              </p>
            </ActionDock>
          </form>
        </>
      ) : (
        <>
          <header className={PAGE_HEADER_CLASS}>
            <div>
              <h1 ref={headingRef} tabIndex={-1} className={STEP_HEADING_CLASS}>
                Revisá tu email
              </h1>
              <StepIntro>
                Te enviamos un código a <b className="font-semibold break-all text-ivory">{state.email}</b>.
              </StepIntro>
            </div>
          </header>
          <div className="mt-6">
            <CodeStep
              codigo={state.codigo}
              onCodigoChange={(valor) => dispatch({ type: "campo", campo: "codigo", valor })}
              cooldown={cooldown}
              onCooldown={({ startedAt, seconds }) => {
                setEspera(seconds);
                dispatch({ type: "reenviado", en: startedAt });
              }}
              validate={() => {
                if (!rechazado) return null;
                setNombreIntentado(true);
                return localUsernameProblem(state.username);
              }}
              onSubmit={async () => {
                const result = await verifyEmailAction(
                  formData({
                    email: state.email,
                    codigo: state.codigo,
                    password: state.password,
                    username: state.username,
                  }),
                );
                if (result?.codigo !== "username_en_uso") return result;
                // El error va en el campo del nombre: el código sigue sirviendo.
                setRechazado({ nombre: normalizeUsername(state.username), motivo: result.error ?? "" });
              }}
              onResend={() => resendCodeAction(formData({ email: state.email }))}
              submitLabel="Verificar y entrar"
              pendingLabel="Verificando…"
            >
              {rechazado && (
                <UsernameField
                  id="registro-usuario-nuevo"
                  value={state.username}
                  onChange={(valor) => dispatch({ type: "campo", campo: "username", valor })}
                  availability={availability}
                  serverError={usernameSubmitError(state.username, nombreIntentado, rechazado)}
                  autoFocus
                />
              )}
            </CodeStep>
          </div>
        </>
      )}
    </AuthScreen>
  );
}
