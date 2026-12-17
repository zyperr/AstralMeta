import type { ReactNode } from "react";
import { FOCUS_RING } from "../../utils/ui";

interface ResultsBarProps {
  /** Texto del conteo, p. ej. "12 conos de luz". */
  children: ReactNode;
  canReset: boolean;
  onReset: () => void;
}

export function ResultsBar({ children, canReset, onReset }: ResultsBarProps) {
  return (
    <div className="mt-[22px] mb-4 flex items-center justify-between gap-3 text-[13.5px] text-mute">
      <p aria-live="polite">{children}</p>
      {canReset && (
        <button
          type="button"
          onClick={onReset}
          className={`cursor-pointer text-brass underline underline-offset-4 ${FOCUS_RING}`}
        >
          Restablecer filtros
        </button>
      )}
    </div>
  );
}
