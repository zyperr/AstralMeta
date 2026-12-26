"use client";

import { useActionState } from "react";
import { loginAction } from "../actions/auth.actions";
import { ALERT_CLASS, INPUT_CLASS, PRIMARY_BUTTON } from "../utils/auth.utils";

const ERROR_ID = "login-error";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, { error: null, email: "" });
  const invalid = state.error ? true : undefined;
  const describedBy = state.error ? ERROR_ID : undefined;

  return (
    <form action={formAction} className="flex min-w-0 flex-col gap-4">
      {state.error && (
        <p id={ERROR_ID} role="alert" className={ALERT_CLASS}>
          {state.error}
        </p>
      )}
      <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-soft">
        Email
        <input
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.email}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={INPUT_CLASS}
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-soft">
        Contraseña
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={INPUT_CLASS}
        />
      </label>
      <button type="submit" disabled={pending} className={`mt-1 ${PRIMARY_BUTTON}`}>
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
