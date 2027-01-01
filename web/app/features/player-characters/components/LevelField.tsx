"use client";

import { useId, useState } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { parseLevelText, stepLevel } from "../utils/level-field";
import { MinusIcon, PlusIcon } from "./GameIcons";

interface LevelFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Texto antes del número (`+` en las piezas). */
  prefix?: string;
  onCommit: (value: number) => void;
  /** Texto de ayuda enlazado con el campo. */
  hint?: string;
}

const STEP_BUTTON = `grid size-12 shrink-0 place-items-center rounded-xs border border-line-strong text-ivory transition-colors hover:border-brass hover:text-brass aria-disabled:cursor-default aria-disabled:text-faint aria-disabled:hover:border-line-strong aria-disabled:hover:text-faint ${FOCUS_RING}`;

/**
 * Campo de nivel entre − y + (L12). Se escribe el número y se aplica con Enter o al salir, nunca a medio
 * escribir; fuera de rango se ajusta; vacío vuelve al valor anterior; tocar + o − parte de lo escrito; cada
 * toque selecciona todo el número. Botones de 48 px.
 */
export function LevelField({ label, value, min, max, prefix = "", onCommit, hint }: LevelFieldProps) {
  const id = useId();
  const [typed, setTyped] = useState<{ text: string; of: number } | null>(null);
  // Lo escrito vale mientras el valor de afuera no cambie: si cambia por otra vía, manda el de afuera.
  const text = typed && typed.of === value ? typed.text : String(value);
  const pending = typed !== null && typed.of === value;

  const commit = () => {
    const parsed = pending ? parseLevelText(typed.text, min, max) : null;
    setTyped(null);
    if (parsed !== null && parsed !== value) onCommit(parsed);
  };
  const step = (delta: number) => {
    const next = stepLevel(text, value, delta, min, max);
    setTyped(null);
    if (next !== value) onCommit(next);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-soft">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Bajar ${label.toLowerCase()}`}
          aria-disabled={value <= min && !pending}
          onClick={() => step(-1)}
          className={STEP_BUTTON}
        >
          <MinusIcon />
        </button>
        <div className="relative flex-1">
          {prefix && (
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-lg text-mute">
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            maxLength={2}
            value={text}
            aria-label={`${label}, de ${min} a ${max}`}
            aria-describedby={hint ? `${id}-hint` : undefined}
            onFocus={(field) => field.currentTarget.select()}
            onClick={(field) => field.currentTarget.select()}
            onChange={(field) => setTyped({ text: field.target.value, of: value })}
            onBlur={commit}
            onKeyDown={(press) => {
              if (press.key === "Enter") {
                press.preventDefault();
                commit();
                press.currentTarget.select();
              }
            }}
            className={`min-h-12 w-full rounded-xs border border-line-strong bg-void text-center font-mono text-xl font-semibold text-brass hover:border-brass ${FOCUS_RING} ${prefix ? "pl-6" : ""}`}
          />
        </div>
        <button
          type="button"
          aria-label={`Subir ${label.toLowerCase()}`}
          aria-disabled={value >= max && !pending}
          onClick={() => step(1)}
          className={STEP_BUTTON}
        >
          <PlusIcon />
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm leading-normal text-mute">
          {hint}
        </p>
      )}
    </div>
  );
}
