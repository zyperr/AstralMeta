"use client";

import { useState } from "react";
import { CODE_LENGTH, sanitizeCode } from "../utils/registro.flow";

interface CodeInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
  describedBy?: string;
  invalid?: boolean;
}

/**
 * Código de 6 dígitos: un solo input con `one-time-code` (el teléfono lo sugiere y se puede pegar
 * entero), dibujado en 6 casillas. Las casillas son decorativas; el lector de pantalla lee el input.
 */
export function CodeInput({ id, value, onChange, labelledBy, describedBy, invalid }: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <div className="relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-brass">
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, index) => (
          <span
            key={index}
            className={`grid h-14 place-items-center rounded-xs bg-void font-mono text-2xl font-medium text-ivory ${
              invalid
                ? "border-2 border-error"
                : focused && index === active
                  ? "border-2 border-brass"
                  : "border border-line-strong"
            }`}
          >
            {value[index] ?? ""}
          </span>
        ))}
      </div>
      <input
        id={id}
        name="codigo"
        value={value}
        onChange={(event) => onChange(sanitizeCode(event.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={CODE_LENGTH}
        required
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
      />
    </div>
  );
}
