import type { OAuthProvider } from "../interfaces/auth.interface";

/** Íconos de los flujos de cuenta. Decorativos: el texto de al lado dice lo mismo. */

interface IconProps {
  className?: string;
}

const STROKE = "fill-none stroke-current";

export function GoogleIcon({ className = "size-[22px]" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 fill-current ${className}`}>
      <path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7zM12 21c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21zM6.7 13.3a5.7 5.7 0 0 1 0-3.6V7.2H3.5a9.5 9.5 0 0 0 0 8.6l3.2-2.5zM12 5.8c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.2l3.2 2.5C7.4 7.5 9.5 5.8 12 5.8z" />
    </svg>
  );
}

export function DiscordIcon({ className = "size-[22px]" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 fill-current ${className}`}>
      <path d="M19.3 5.3A16.6 16.6 0 0 0 15.2 4l-.5 1a15.4 15.4 0 0 0-5.4 0l-.5-1a16.6 16.6 0 0 0-4.1 1.3C2.1 9.2 1.4 13 1.7 16.7a16.7 16.7 0 0 0 5.1 2.6l1.1-1.8c-.6-.2-1.2-.5-1.7-.8l.4-.3a11.9 11.9 0 0 0 10.4 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.8a16.6 16.6 0 0 0 5.1-2.6c.4-4.3-.7-8-2.6-11.4zM8.5 14.4c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm7 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z" />
    </svg>
  );
}

export function ProviderIcon({ provider, className }: IconProps & { provider: OAuthProvider }) {
  return provider === "google" ? <GoogleIcon className={className} /> : <DiscordIcon className={className} />;
}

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

export function KeyIcon({ className = "size-[22px]" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${STROKE} stroke-2 ${className}`}>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9M17 6l3 3M15 8l2 2" strokeLinecap="round" />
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
