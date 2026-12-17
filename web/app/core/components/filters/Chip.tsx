import type { CSSProperties, ReactNode } from "react";
import { FOCUS_RING } from "../../utils/ui";

/** Botón de filtro. El estado activo se pinta con aria-pressed; sin resultados, borde punteado. */
export const CHIP = `group/chip inline-flex h-[34px] flex-none cursor-pointer items-center gap-1.5 rounded-xs border border-line px-3 text-[13.5px] text-mute transition-colors hover:border-line-strong hover:text-ivory aria-pressed:border-ivory aria-pressed:bg-ivory aria-pressed:font-semibold aria-pressed:text-void data-[empty=true]:not-aria-pressed:border-dashed data-[empty=true]:not-aria-pressed:text-faint ${FOCUS_RING}`;

interface ChipProps {
  pressed: boolean;
  onClick: () => void;
  /** Cuántos resultados deja esta opción con los demás filtros aplicados. */
  count?: number;
  /** Opción sin resultados: se atenúa (con color, no con opacidad, para mantener el contraste). */
  empty?: boolean;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
}

export function Chip({
  pressed,
  onClick,
  count,
  empty = false,
  children,
  className = "",
  style,
  "aria-label": ariaLabel,
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      data-empty={empty}
      aria-label={ariaLabel}
      onClick={onClick}
      style={style}
      className={`${CHIP} ${className}`.trim()}
    >
      {children}
      {count !== undefined && (
        <span className="font-mono text-xs text-mute group-data-[empty=true]/chip:text-faint group-aria-pressed/chip:text-void/70">
          {count}
        </span>
      )}
    </button>
  );
}
