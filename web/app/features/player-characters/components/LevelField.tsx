"use client";

import { useId, useState } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { parseLevelText, stepLevelTo } from "../utils/level-field";
import { MinusIcon, PlusIcon } from "./GameIcons";
import { StepButton } from "./StepButton";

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

/**
 * Campo de nivel entre − y + (L12). Se escribe el número y se aplica con Enter o al salir, nunca a medio
 * escribir; fuera de rango se ajusta; vacío vuelve al valor anterior; tocar + o − parte de lo escrito; cada
 * toque selecciona todo el número. Botones de 48 px (`StepButton`): mantener apretado repite y frena en los límites,
 * sin menú del navegador.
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
  // Un paso desde lo escrito (o el valor); dice si se aplicó, así mantener apretado frena en el mínimo y el máximo.
  const step = (delta: number): boolean => {
    const next = stepLevelTo(text, value, delta, min, max);
    setTyped(null);
    if (next === null) return false;
    onCommit(next);
    return true;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-soft">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <StepButton label={`Bajar ${label.toLowerCase()}`} disabled={value <= min && !pending} step={() => step(-1)}>
          <MinusIcon />
        </StepButton>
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
        <StepButton label={`Subir ${label.toLowerCase()}`} disabled={value >= max && !pending} step={() => step(1)}>
          <PlusIcon />
        </StepButton>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm leading-normal text-mute">
          {hint}
        </p>
      )}
    </div>
  );
}
