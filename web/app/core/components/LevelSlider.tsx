"use client";

import type { ReactNode } from "react";
import { FOCUS_RING } from "../utils/ui";

interface LevelSliderProps {
  id: string;
  /** Etiqueta del control (puede llevar texto solo para lectores de pantalla). */
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Texto que lee el lector de pantalla (aria-valuetext). */
  valueText: string;
  className?: string;
}

/**
 * Control de nivel con input range. El color lo pone el contenedor con la variable CSS `--el`.
 */
export function LevelSlider({
  id,
  label,
  value,
  min,
  max,
  onChange,
  valueText,
  className = "",
}: LevelSliderProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium text-soft">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={valueText}
        className={`mt-2 block h-6 w-full cursor-pointer accent-(--el) ${FOCUS_RING}`}
      />
    </div>
  );
}
