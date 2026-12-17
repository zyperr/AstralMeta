const STAR =
  "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z";

interface StarsProps {
  count: number;
  /** Lado de cada estrella en px. */
  size?: number;
  className?: string;
  /** Si es true no se anuncia a lectores de pantalla (el texto ya lo dice otro elemento). */
  decorative?: boolean;
}

export function Stars({ count, size = 14, className = "", decorative = false }: StarsProps) {
  return (
    <span
      className={`inline-flex gap-0.5 ${className}`}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": `${count} estrellas` })}
    >
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path d={STAR} fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}
