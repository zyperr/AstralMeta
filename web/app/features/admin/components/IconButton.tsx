import { FOCUS_RING } from "../../../core/utils/ui";

const ICON_BUTTON = `grid size-11 flex-none place-items-center rounded-xs border border-line text-soft not-aria-disabled:hover:border-brass not-aria-disabled:hover:text-ivory aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-faint ${FOCUS_RING}`;

const ICONS = {
  previous: "M15 9H3M8 4L3 9l5 5",
  next: "M3 9h12M10 4l5 5-5 5",
  up: "M9 15V3M4 8l5-5 5 5",
  down: "M9 3v12M4 10l5 5 5-5",
  close: "M4 4l10 10M14 4L4 14",
};

interface IconButtonProps {
  icon: keyof typeof ICONS;
  label: string;
  /** En un extremo: se marca con aria-disabled, no disabled, para no perder el foco. */
  inactive?: boolean;
  onClick: () => void;
}

/** Botón cuadrado de solo ícono; `label` es su nombre accesible. */
export function IconButton({ icon, label, inactive, onClick }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-disabled={inactive}
      aria-label={label}
      title={label}
      className={ICON_BUTTON}
    >
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[18px] fill-none stroke-current stroke-[1.8]"
      >
        <path d={ICONS[icon]} />
      </svg>
    </button>
  );
}
