"use client";

import type { Availability } from "../utils/registro.flow";
import { HINT_CLASS, INPUT_CLASS } from "../utils/auth.utils";
import { FieldMessage } from "./Notice";

interface UsernameFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  availability: Availability;
  /** Error del envío (p. ej. 409 de la API), que manda sobre la consulta. */
  serverError?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
}

function statusMessage(availability: Availability) {
  switch (availability.estado) {
    case "comprobando":
      return { tone: "pending", text: "Comprobando si está libre…" } as const;
    case "libre":
      return { tone: "ok", text: "Está libre." } as const;
    case "actual":
      return { tone: "info", text: "Es tu nombre actual." } as const;
    case "invalido":
    case "tomado":
      return { tone: "error", text: availability.motivo } as const;
    case "error":
      return { tone: "info", text: availability.motivo } as const;
    default:
      return null;
  }
}

/** Nombre de usuario con la consulta de disponibilidad en vivo (R8, R9, R11). */
export function UsernameField({
  id,
  value,
  onChange,
  availability,
  serverError,
  disabled,
  autoFocus,
}: UsernameFieldProps) {
  const status = serverError ? ({ tone: "error", text: serverError } as const) : statusMessage(availability);
  const invalid = status?.tone === "error";
  const messageId = `${id}-estado`;
  const hintId = `${id}-ayuda`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-soft">
        Nombre de usuario
      </label>
      <input
        id={id}
        name="username"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="nickname"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={64}
        required
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        aria-describedby={`${messageId} ${hintId}`}
        className={INPUT_CLASS}
      />
      <div id={messageId} aria-live="polite" className="min-h-5">
        {status && <FieldMessage tone={status.tone}>{status.text}</FieldMessage>}
      </div>
      <p id={hintId} className={HINT_CLASS}>
        3 a 20 caracteres: minúsculas, números, _ y -. Es tu nombre público.
      </p>
    </div>
  );
}
