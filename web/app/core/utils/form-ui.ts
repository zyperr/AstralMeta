import { FOCUS_RING } from "./ui";

// Regla de la US-24 (L21): botones de 48 px, 20 px entre elementos (gap-5) y acciones secundarias
// separadas de la principal. Los usan las cuentas (auth) y los personajes del jugador.

export const PRIMARY_BUTTON = `inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xs border border-brass bg-brass px-4 text-sm font-semibold text-void transition-colors hover:border-ivory hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`;

export const SECONDARY_BUTTON = `inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xs border border-line-strong px-4 text-sm font-semibold text-ivory transition-colors hover:border-brass hover:text-brass disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`;

/** Acción irreversible: borde de error de 2 px, ícono y texto (nunca el color solo). */
export const DANGER_BUTTON = `inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xs border-2 border-error px-4 text-sm font-semibold text-ivory transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`;

export const INPUT_CLASS = `min-h-12 w-full min-w-0 rounded-xs border border-line-strong bg-void px-3 text-base font-normal text-ivory hover:border-brass aria-[invalid=true]:border-2 aria-[invalid=true]:border-error ${FOCUS_RING}`;

export const LABEL_CLASS = "flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-soft";

export const HINT_CLASS = "text-sm leading-normal font-normal text-mute";

export const LINK_CLASS = `font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`;
