"use client";

import { type FormEvent, useState, useTransition } from "react";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { forgotPasswordAction, resetPasswordAction } from "../actions/registro.actions";
import { type Cooldown, startCooldown } from "../hooks/useCooldown";
import { useFocusOnChange } from "../hooks/useFocusOnChange";
import { HINT_CLASS, INPUT_CLASS, LABEL_CLASS, PRIMARY_BUTTON, STEP_HEADING_CLASS } from "../utils/auth.utils";
import { looksLikeEmail, passwordProblem } from "../utils/registro.flow";
import { ActionDock } from "./ActionDock";
import { Spinner } from "./AuthIcons";
import { AuthScreen, StepBar, StepIntro } from "./AuthScreen";
import { CodeStep } from "./CodeStep";
import { FieldMessage, Notice } from "./Notice";
import { PasswordInput } from "./PasswordInput";

function formData(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/** "Olvidé mi contraseña" (R22-R24): email, después código y contraseña nueva. */
export function RecoverFlow() {
  const [paso, setPaso] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [password, setPassword] = useState("");
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPwProblem, setShowPwProblem] = useState(false);
  const [pending, startTransition] = useTransition();
  const headingRef = useFocusOnChange<HTMLHeadingElement>(paso);
  const pwProblem = passwordProblem(password);

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!looksLikeEmail(email)) {
      setError("Escribí un email válido.");
      return;
    }
    startTransition(async () => {
      const result = await forgotPasswordAction(formData({ email }));
      if (result.ok) {
        setError(null);
        setCodigo("");
        setCooldown(startCooldown());
        setPaso(2);
      } else {
        setError(result.error);
      }
    });
  }

  const bar =
    paso === 1 ? (
      <StepBar back={{ label: "Ingresar", href: "/ingresar" }} step={{ current: 1, total: 2 }} />
    ) : (
      <StepBar back={{ label: "Paso 1", onClick: () => setPaso(1) }} step={{ current: 2, total: 2 }} />
    );

  return (
    <AuthScreen bar={bar}>
      <header className={PAGE_HEADER_CLASS}>
        <div>
          <h1 ref={headingRef} tabIndex={-1} className={STEP_HEADING_CLASS}>
            {paso === 1 ? "Recuperá tu contraseña" : "Elegí una contraseña nueva"}
          </h1>
          <StepIntro>
            {paso === 1 ? (
              "Te mandamos un código al email de tu cuenta. Con él elegís una contraseña nueva."
            ) : (
              <>
                Si <b className="font-semibold break-all text-ivory">{email.trim()}</b> tiene una cuenta, te
                enviamos un código.
              </>
            )}
          </StepIntro>
        </div>
      </header>

      {paso === 1 ? (
        <form onSubmit={submitEmail} noValidate className="mt-6 flex min-w-0 flex-col gap-5">
          {error && (
            <Notice tone="error" id="recuperar-error">
              {error}
            </Notice>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="recuperar-email" className={LABEL_CLASS}>
              Email
            </label>
            <input
              id="recuperar-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              readOnly={pending}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? "recuperar-error" : undefined}
              className={INPUT_CLASS}
            />
          </div>
          <p className={HINT_CLASS}>Si entrabas solo con Google o Discord, este paso te crea una contraseña.</p>
          <p className={HINT_CLASS}>Al guardar la contraseña nueva se cierran todas tus sesiones.</p>
          <ActionDock>
            <button type="submit" disabled={pending} aria-busy={pending} className={PRIMARY_BUTTON}>
              {pending && <Spinner />}
              {pending ? "Enviando código…" : "Enviar código"}
            </button>
          </ActionDock>
        </form>
      ) : (
        <div className="mt-6">
          <CodeStep
            codigo={codigo}
            onCodigoChange={setCodigo}
            cooldown={cooldown}
            onCooldown={setCooldown}
            validate={() => {
              setShowPwProblem(true);
              return pwProblem;
            }}
            onSubmit={() => resetPasswordAction(formData({ email, codigo, password }))}
            onResend={() => forgotPasswordAction(formData({ email }))}
            submitLabel="Guardar contraseña"
            pendingLabel="Guardando…"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="recuperar-password" className={LABEL_CLASS}>
                Contraseña nueva
              </label>
              <PasswordInput
                id="recuperar-password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={setPassword}
                invalid={showPwProblem && Boolean(pwProblem)}
                describedBy="recuperar-password-ayuda"
              />
              <div id="recuperar-password-ayuda" aria-live="polite">
                <FieldMessage tone={pwProblem ? (showPwProblem ? "error" : "info") : "ok"}>
                  {pwProblem ? (password ? pwProblem : "Mínimo 12 caracteres.") : "La contraseña cumple el largo."}
                </FieldMessage>
              </div>
            </div>
          </CodeStep>
        </div>
      )}
    </AuthScreen>
  );
}
