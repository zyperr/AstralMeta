import { FOCUS_RING } from "../../../core/utils/ui";

// Los estilos de botones y campos son compartidos: viven en core/utils/form-ui.ts.
export {
  DANGER_BUTTON,
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  LINK_CLASS,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "../../../core/utils/form-ui";

export const ALERT_CLASS = "border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm text-ivory";

/** Botón del proveedor: grande y arriba (dirección 02). */
export const PROVIDER_BUTTON = `flex min-h-13 w-full items-center gap-3 rounded-xs border border-line-strong bg-hull-2 px-4 text-[15px] font-semibold text-ivory transition-colors hover:border-brass ${FOCUS_RING}`;

/** Título de cada paso: recibe el foco al cambiar de paso. */
export const STEP_HEADING_CLASS = `font-display text-[clamp(1.7rem,7vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] break-words ${FOCUS_RING}`;

