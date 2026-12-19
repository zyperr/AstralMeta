"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { DomainStage } from "../interfaces/material.interface";
import { availabilityLabel, defaultStageIndex, toRoman } from "../utils/material.utils";

interface DifficultyPickerProps {
  stages: DomainStage[];
  /** Cálices: el costo de Poder trazacaminos es por oleada. */
  staminaPerWave: boolean;
  domainName: string;
}

const MARK =
  "relative grid h-10 min-w-0 flex-1 place-items-center font-display text-sm font-semibold";

/**
 * Selector de dificultad de un dominio. Una fila de marcas con números romanos (como en el
 * juego), tipo control segmentado, y debajo los datos de la dificultad elegida y una línea de
 * estado con alto reservado para que las tarjetas queden del mismo tamaño.
 */
export function DifficultyPicker({ stages, staminaPerWave, domainName }: DifficultyPickerProps) {
  const [selected, setSelected] = useState(() => defaultStageIndex(stages));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelId = useId();

  if (stages.length === 0) return null;

  const stage = stages[Math.min(selected, stages.length - 1)];
  const availability = availabilityLabel(stages);
  const hasMissingStages = stages.some((s) => !s.dropsMaterial);

  function select(index: number) {
    setSelected(index);
    refs.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = stages.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        next = selected >= last ? 0 : selected + 1;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        next = selected <= 0 ? last : selected - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next);
  }

  return (
    <div className="min-w-0">
      <div
        role="radiogroup"
        aria-label={`Dificultad de ${domainName}`}
        aria-controls={panelId}
        onKeyDown={onKeyDown}
        className="flex gap-1.5"
      >
        {stages.map((item, index) => {
          const checked = index === selected;
          const roman = toRoman(item.difficulty);
          const label = `Dificultad ${roman}${item.dropsMaterial ? "" : ", no suelta este material"}`;
          return (
            <button
              key={item.difficulty}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={label}
              tabIndex={checked ? 0 : -1}
              onClick={() => setSelected(index)}
              className={`${MARK} ${FOCUS_RING}`}
            >
              <span
                aria-hidden="true"
                style={{ "--cut": "8px" } as CSSProperties}
                className={`chamfer absolute inset-0 ${
                  checked ? "bg-brass" : item.dropsMaterial ? "bg-line-strong" : "bg-line"
                }`}
              >
                {!checked && (
                  <span
                    style={{ "--cut": "7px" } as CSSProperties}
                    className={`chamfer absolute inset-px bg-hull ${
                      item.dropsMaterial ? "" : "border border-dashed border-faint"
                    }`}
                  />
                )}
              </span>
              <span
                aria-hidden="true"
                className={`relative ${
                  checked ? "text-void" : item.dropsMaterial ? "text-mute" : "text-faint"
                }`}
              >
                {roman}
              </span>
            </button>
          );
        })}
      </div>

      <div id={panelId} aria-live="polite" className="mt-3 min-w-0">
        <dl className="grid gap-1.5 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-mute">Nivel de Equilibrio</dt>
            <dd className="font-mono font-medium text-brass tabular-nums">{stage.worldLevel}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-mute">Nivel de enemigos</dt>
            <dd className="font-mono font-medium text-brass tabular-nums">{stage.enemyLevel}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-mute">Poder trazacaminos</dt>
            <dd className="font-mono font-medium whitespace-nowrap text-brass tabular-nums">
              {stage.staminaCost}
              {staminaPerWave && (
                <span className="font-body text-xs font-normal text-mute"> por oleada</span>
              )}
            </dd>
          </div>
        </dl>

        {hasMissingStages && (
          <p className="mt-3 min-h-[2lh] text-xs">
            {stage.dropsMaterial ? (
              availability && <span className="text-mute">{availability}.</span>
            ) : (
              <span className="text-faint">
                <span aria-hidden="true">— </span>
                No lo suelta en esta dificultad.
                {availability && ` ${availability}.`}
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
