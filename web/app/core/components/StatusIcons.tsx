/** Íconos de estado compartidos (aviso, error, listo, flecha, carga). Decorativos: el texto de al lado dice lo mismo. */

interface IconProps {
  className?: string;
}

const STROKE = "fill-none stroke-current";

export function OkIcon({ className = "size-4" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${STROKE} stroke-[2.4] ${className}`}>
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WarnIcon({ className = "size-4" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M12 3l10 18H2z" className={`${STROKE} stroke-2`} strokeLinejoin="round" />
      <path d="M12 10v5" className={`${STROKE} stroke-2`} strokeLinecap="round" />
      <circle cx="12" cy="18" r="1.2" className="fill-current" />
    </svg>
  );
}

export function InfoIcon({ className = "size-4" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M12 2l10 10-10 10L2 12z" className={`${STROKE} stroke-2`} strokeLinejoin="round" />
      <path d="M12 11v5" className={`${STROKE} stroke-2`} strokeLinecap="round" />
      <circle cx="12" cy="8" r="1.2" className="fill-current" />
    </svg>
  );
}

export function ChevronIcon({ className = "size-4", direction = "right" }: IconProps & { direction?: "right" | "left" | "down" }) {
  const rotate = direction === "left" ? "rotate-180" : direction === "down" ? "rotate-90" : "";
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${STROKE} stroke-[2.2] ${rotate} ${className}`}>
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Indicador de carga: gira solo si el usuario no pidió reducir el movimiento. */
export function Spinner({ className = "size-4" }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin ${className}`}
    />
  );
}
