"use client";

import { type FormEvent, type ReactNode, useId, useState, useTransition } from "react";
import { type Cooldown, startCooldown, useCooldown } from "../hooks/useCooldown";
import type { ActionResult } from "../interfaces/auth.interface";
import { HINT_CLASS, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../utils/auth.utils";
import { isCode } from "../utils/registro.flow";
import { ActionDock } from "./ActionDock";
import { Spinner } from "./AuthIcons";
import { CodeInput } from "./CodeInput";
import { FieldMessage, Notice } from "./Notice";

interface CodeStepProps {
  codigo: string;
  onCodigoChange: (value: string) => void;
  cooldown: Cooldown | null;
  onCooldown: (cooldown: Cooldown) => void;
  /** Envía el código (y lo que haga falta); si sale bien, la acción redirige. */
  onSubmit: () => Promise<ActionResult | undefined>;
  onResend: () => Promise<ActionResult>;
  /** Validación propia antes de enviar (p. ej. la contraseña nueva). */
  validate?: () => string | null;
  submitLabel: string;
  pendingLabel: string;
  /** Campos extra después del código. */
  children?: ReactNode;
}

/** Paso del código de 6 dígitos con "Reenviar código" y su espera de 60 s (R2-R4). */
export function CodeStep({
  codigo,
  onCodigoChange,
  cooldown,
  onCooldown,
  onSubmit,
  onResend,
  validate,
  submitLabel,
  pendingLabel,
  children,
}: CodeStepProps) {
  const id = useId();
  const labelId = `${id}-etiqueta`;
  const errorId = `${id}-error`;
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const [resending, startResend] = useTransition();
  const left = useCooldown(cooldown);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCode(codigo)) {
      setError("Ingresá los 6 dígitos del código.");
      return;
    }
    const problem = validate?.();
    if (problem) {
      setError(null);
      return;
    }
    setError(null);
    setInfo(null);
    startSubmit(async () => {
      const result = await onSubmit();
      if (result && !result.ok) setError(result.error);
    });
  }

  function resend() {
    startResend(async () => {
      const result = await onResend();
      if (result.ok) {
        setError(null);
        setInfo("Te enviamos un código nuevo. El anterior ya no sirve.");
        onCodigoChange("");
        onCooldown(startCooldown());
      } else {
        setInfo(null);
        setError(result.error);
        if (result.retryAfter) onCooldown(startCooldown(result.retryAfter));
      }
    });
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-5">
      {info && <Notice tone="ok">{info}</Notice>}
      <div className="flex flex-col gap-1.5">
        <span id={labelId} className="text-sm font-semibold text-soft">
          Código de 6 dígitos
        </span>
        <CodeInput
          id={`${id}-codigo`}
          value={codigo}
          onChange={(value) => {
            onCodigoChange(value);
            if (error) setError(null);
          }}
          labelledBy={labelId}
          describedBy={error ? errorId : undefined}
          invalid={Boolean(error)}
        />
        <div role="alert" id={errorId}>
          {error && <FieldMessage tone="error">{error}</FieldMessage>}
        </div>
        <p className={HINT_CLASS}>Pegá el código completo o escribilo. Vence en 15 minutos.</p>
      </div>

      {children}

      <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className={HINT_CLASS}>¿No llegó? Revisá spam.</p>
        <button
          type="button"
          onClick={resend}
          disabled={left > 0 || resending}
          aria-describedby={left > 0 ? `${id}-espera` : undefined}
          className={`${SECONDARY_BUTTON} sm:w-auto`}
        >
          {resending ? <Spinner /> : null}
          {resending ? "Enviando…" : left > 0 ? `Reenviar en ${left} s` : "Reenviar código"}
        </button>
      </div>
      {left > 0 && (
        <p id={`${id}-espera`} className="sr-only">
          Podés pedir otro código en {left} segundos.
        </p>
      )}
      <p className={HINT_CLASS}>Después de 5 intentos fallidos el código se anula y hay que pedir otro.</p>

      <ActionDock>
        <button type="submit" disabled={submitting} aria-busy={submitting} className={PRIMARY_BUTTON}>
          {submitting && <Spinner />}
          {submitting ? pendingLabel : submitLabel}
        </button>
      </ActionDock>
    </form>
  );
}
