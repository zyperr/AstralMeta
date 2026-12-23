import { Chip } from "./Chip";

interface EmptyStateProps {
  title: string;
  hint: string;
  /** Si no se pasa, no se muestra el botón para restablecer. */
  onReset?: () => void;
}

export function EmptyState({ title, hint, onReset }: EmptyStateProps) {
  return (
    <div className="grid justify-items-start gap-2 border border-dashed border-line-strong px-7 py-9 text-mute">
      <p>
        <strong className="font-semibold text-ivory">{title}</strong>
      </p>
      <p>{hint}</p>
      {onReset && (
        <Chip pressed={false} onClick={onReset} className="mt-2">
          Restablecer filtros
        </Chip>
      )}
    </div>
  );
}
