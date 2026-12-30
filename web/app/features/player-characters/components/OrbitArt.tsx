/**
 * Ilustración de los estados vacíos: un rombo con dos órbitas. La exterior, con su punto, gira una
 * vuelta cada 16 s (L10) solo si el usuario no pidió reducir el movimiento (ver `.orbit-spin`).
 */
export function OrbitArt({ className = "size-34" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" focusable="false" className={className}>
      <g className="orbit-spin">
        <circle cx="80" cy="80" r="70" fill="none" stroke="rgb(226 208 160 / .2)" />
        <circle cx="148" cy="62" r="4" fill="#e8d2a0" />
      </g>
      <circle cx="80" cy="80" r="50" fill="none" stroke="rgb(226 208 160 / .2)" strokeDasharray="3 6" />
      <path d="M80 38l30 42-30 42-30-42z" fill="none" stroke="#e8d2a0" strokeWidth="2" />
      <path d="M80 62l12 18-12 18-12-18z" fill="#e8d2a0" />
    </svg>
  );
}
