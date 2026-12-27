import { FOCUS_RING } from "../../../core/utils/ui";

const BUTTON_BASE = `inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xs border px-4 whitespace-nowrap transition-colors motion-reduce:transition-none ${FOCUS_RING}`;

export const PANEL_BUTTON = `${BUTTON_BASE} border-line-strong text-ivory hover:border-brass hover:bg-hull-2`;

export const PANEL_PRIMARY_BUTTON = `${BUTTON_BASE} border-brass bg-brass font-semibold text-void hover:border-ivory hover:bg-ivory aria-disabled:cursor-default aria-disabled:border-line aria-disabled:bg-hull-2 aria-disabled:text-faint`;

/** Espacio que el `<main>` de un editor deja abajo para la barra de publicación. */
export const PUBLISH_BAR_SPACE = "pb-[calc(230px+env(safe-area-inset-bottom))]";
