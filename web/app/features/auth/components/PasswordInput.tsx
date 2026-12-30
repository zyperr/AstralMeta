"use client";

import { useState } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { INPUT_CLASS } from "../utils/auth.utils";

interface PasswordInputProps {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  describedBy?: string;
  invalid?: boolean;
  required?: boolean;
}

/** Campo de contraseña con "Mostrar". El valor vive solo en el estado del formulario. */
export function PasswordInput({
  id,
  name,
  value,
  onChange,
  autoComplete,
  describedBy,
  invalid,
  required = true,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="relative flex min-w-0">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`${INPUT_CLASS} pr-24`}
      />
      <button
        type="button"
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
        className={`absolute inset-y-1 right-1 min-w-18 rounded-xs px-2.5 text-[13px] font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}
      >
        {visible ? "Ocultar" : "Mostrar"}
        <span className="sr-only"> la contraseña</span>
      </button>
    </span>
  );
}
