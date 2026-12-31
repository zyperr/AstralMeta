/** Línea de latón con rombo bajo un encabezado (la misma que resuelve `PageHeader`). Sumar `pb-*` al usarla. */
export const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";

/** Anillo de foco visible, común a todos los controles. */
export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass";

const BUTTON_BASE = `inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xs border px-4 whitespace-nowrap transition-colors motion-reduce:transition-none ${FOCUS_RING}`;

/** Botón de contorno de los diálogos de confirmación y del panel. */
export const PANEL_BUTTON = `${BUTTON_BASE} border-line-strong text-ivory hover:border-brass hover:bg-hull-2`;

/** Acción principal de esos mismos diálogos. */
export const PANEL_PRIMARY_BUTTON = `${BUTTON_BASE} border-brass bg-brass font-semibold text-void hover:border-ivory hover:bg-ivory aria-disabled:cursor-default aria-disabled:border-line aria-disabled:bg-hull-2 aria-disabled:text-faint`;
