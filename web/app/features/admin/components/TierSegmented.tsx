import type { ReactNode, Ref } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";

export interface SegmentedOption<T extends string> {
  value: T;
  text: ReactNode;
  /** Nombre accesible, si el texto visible no alcanza. */
  name?: string;
}

interface TierSegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** Debe fijar el `display` (`flex` o `inline-flex`). */
  className: string;
  ref?: Ref<HTMLDivElement>;
}

/** Control segmentado: una sola opción activa, marcada con aria-pressed. */
export function TierSegmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  ref,
}: TierSegmentedProps<T>) {
  return (
    <div ref={ref} role="group" aria-label={label} className={`rounded-xs border border-line-strong ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-label={option.name}
          onClick={() => onChange(option.value)}
          className={`relative h-11 min-w-11 border-l border-line px-2 font-display text-[15px] leading-tight font-semibold text-mute first:border-l-0 hover:text-ivory focus-visible:z-10 aria-pressed:bg-ivory aria-pressed:text-void ${FOCUS_RING}`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}
