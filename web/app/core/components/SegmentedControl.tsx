import type { ReactNode, Ref } from "react";
import { FOCUS_RING } from "../utils/ui";

export interface SegmentedOption<T extends string> {
  value: T;
  text: ReactNode;
  /** Nombre accesible, si el texto visible no alcanza. */
  name?: string;
  /** Opción sin datos: sigue siendo elegible, pero se ve atenuada (texto `faint`, nunca solo opacidad). */
  muted?: boolean;
  /** No se puede elegir ahora: queda `aria-disabled` (sigue en el orden del teclado y no pierde el foco) y el clic no hace nada. */
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** Debe fijar el `display` (`flex`, `inline-flex` o `grid`). */
  className: string;
  /** Id de la región que controla (aria-controls). */
  controls?: string;
  /** Id del texto que explica por qué hay opciones deshabilitadas. */
  describedBy?: string;
  ref?: Ref<HTMLDivElement>;
}

/** Control segmentado: una sola opción activa, marcada con aria-pressed. Botones de 44 px como mínimo. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  controls,
  describedBy,
  ref,
}: SegmentedControlProps<T>) {
  return (
    <div ref={ref} role="group" aria-label={label} className={`rounded-xs border border-line-strong ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-label={option.name}
          aria-controls={controls}
          aria-disabled={option.disabled ? true : undefined}
          aria-describedby={option.disabled ? describedBy : undefined}
          data-muted={option.muted ? "true" : undefined}
          onClick={() => {
            if (!option.disabled) onChange(option.value);
          }}
          className={`relative min-h-11 min-w-11 border-l border-line px-2 py-1 font-display text-[15px] leading-tight font-semibold text-mute first:border-l-0 hover:text-ivory focus-visible:z-10 data-[muted=true]:not-aria-pressed:text-faint aria-pressed:bg-ivory aria-pressed:text-void aria-disabled:cursor-default aria-disabled:not-aria-pressed:text-faint aria-disabled:not-aria-pressed:hover:text-faint ${FOCUS_RING}`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}
