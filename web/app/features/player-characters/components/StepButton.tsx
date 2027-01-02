"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { createHoldGuard, createHoldRepeat, type HoldGuard, type HoldRepeat } from "../utils/hold-repeat";

export const STEP_BUTTON = `grid size-12 shrink-0 place-items-center rounded-xs border border-line-strong text-ivory transition-colors hover:border-brass hover:text-brass aria-disabled:cursor-default aria-disabled:text-faint aria-disabled:hover:border-line-strong aria-disabled:hover:text-faint ${FOCUS_RING}`;

/**
 * Un botón - o + del editor (nivel de personaje, cono y pieza; substats). Mantenerlo apretado repite el paso
 * (L50) y aplica uno solo con un toque. Con el dedo o el lápiz apoyar no cambia nada: el paso llega al soltar o al
 * cumplirse la espera, y un gesto cancelado (deslizar la pantalla) no aplica ninguno (T14). Nunca abre el menú del navegador ni selecciona texto (L53): sin selección
 * ni callout por CSS, con el ícono sin recibir el toque, y mientras está apretado (y un rato después) el menú
 * contextual y el inicio de selección se frenan en toda la página, caigan donde caigan (`createHoldGuard`).
 */
export function StepButton({
  label,
  disabled,
  describedBy,
  step,
  children,
}: {
  label: string;
  /** Sin margen: `aria-disabled` (no `disabled`) para que el foco no se pierda. */
  disabled: boolean;
  describedBy?: string;
  /** Aplica un paso sobre lo último y dice si se aplicó (false en el extremo o el tope frena la repetición). */
  step: () => boolean;
  children: ReactNode;
}) {
  const latest = useRef(step);
  const hold = useRef<HoldRepeat | null>(null);
  const guard = useRef<HoldGuard | null>(null);
  useEffect(() => {
    latest.current = step;
  });
  // Se arma y se desarma con el botón: al desmontar (por ejemplo al cerrar la hoja con el botón apretado) no
  // queda ningún temporizador ni oyente.
  useEffect(() => {
    const repeat = createHoldRepeat({ step: () => latest.current() });
    const frozen = createHoldGuard(document);
    hold.current = repeat;
    guard.current = frozen;
    return () => {
      repeat.release();
      frozen.dispose();
      hold.current = null;
      guard.current = null;
    };
  }, []);
  const release = () => {
    hold.current?.release();
    guard.current?.end();
  };
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      aria-describedby={disabled ? describedBy : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        guard.current?.start();
        hold.current?.press(event.pointerType);
      }}
      onPointerUp={() => {
        hold.current?.up();
        guard.current?.end();
      }}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => hold.current?.click()}
      className={`${STEP_BUTTON} touch-manipulation select-none [-webkit-touch-callout:none]`}
    >
      <span aria-hidden="true" className="pointer-events-none grid place-items-center">
        {children}
      </span>
    </button>
  );
}
