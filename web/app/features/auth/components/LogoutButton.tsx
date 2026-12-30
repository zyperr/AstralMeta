"use client";

import { useActionState } from "react";
import { logoutAction } from "../actions/auth.actions";
import { useSessionChangedOnDone } from "../hooks/useSessionChangedOnDone";
import { ALERT_CLASS, SECONDARY_BUTTON } from "../utils/auth.utils";

export function LogoutButton() {
  const [state, formAction, pending] = useActionState(logoutAction, { error: null });
  useSessionChangedOnDone(pending);

  return (
    <form action={formAction} className="flex min-w-0 flex-col gap-3">
      {state.error && (
        <p role="alert" className={ALERT_CLASS}>
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={SECONDARY_BUTTON}>
        {pending ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </form>
  );
}
