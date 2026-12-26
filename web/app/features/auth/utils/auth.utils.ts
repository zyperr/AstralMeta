import { FOCUS_RING } from "../../../core/utils/ui";

export const PRIMARY_BUTTON = `inline-flex min-h-11 w-full items-center justify-center rounded-xs border border-brass bg-brass px-4 text-sm font-semibold text-void transition-colors hover:border-ivory hover:bg-ivory disabled:opacity-60 ${FOCUS_RING}`;

export const SECONDARY_BUTTON = `inline-flex min-h-11 w-full items-center justify-center rounded-xs border border-line-strong px-4 text-sm font-semibold text-ivory transition-colors hover:border-brass hover:text-brass disabled:opacity-60 ${FOCUS_RING}`;

export const INPUT_CLASS = `min-h-11 w-full min-w-0 rounded-xs border border-line-strong bg-void px-3 text-base font-normal text-ivory hover:border-brass ${FOCUS_RING}`;

export const ALERT_CLASS = "border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm text-ivory";
