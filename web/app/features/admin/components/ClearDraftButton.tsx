import { PANEL_BUTTON } from "./panel-ui";

/** Las entrega `usePublishDraft` en `clear`. */
export interface ClearDraftButtonProps {
  available: boolean;
  publishing: boolean;
  onClear: () => void;
}

/** Vacía el borrador de una vez. No borra nada de la web hasta publicar y confirmar. */
export function ClearDraftButton({
  label,
  available,
  publishing,
  onClear,
}: ClearDraftButtonProps & { label: string }) {
  if (!available) return null;
  return (
    <div className="mt-12 border-t border-line pt-6">
      <button type="button" onClick={onClear} aria-disabled={publishing} className={PANEL_BUTTON}>
        {label}
      </button>
    </div>
  );
}
