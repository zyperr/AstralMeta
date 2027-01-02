"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { ModalDialog } from "../../../core/components/ModalDialog";
import { FOCUS_RING } from "../../../core/utils/ui";
import { useKeyboardInset } from "../hooks/useKeyboardInset";
import type { BuildItem } from "../interfaces/build-draft.interface";
import { MAX_NOTE_LENGTH, noteSummary } from "../utils/build-draft";
import { pointLength } from "../utils/summary-draft";
import { PANEL_PRIMARY_BUTTON } from "./panel-ui";

interface NoteDialogProps {
  /** El ítem cuya nota se edita; null con el diálogo cerrado. */
  item: BuildItem | null;
  /** Se llama en cada cambio: lo escrito queda en el borrador aunque se cierre de golpe. */
  onChange: (note: string) => void;
  onClose: () => void;
  /** El botón "Nota" de la fila: recupera el foco al cerrar. */
  restoreFocusRef: RefObject<HTMLElement | null>;
}

/** Mini modal para escribir la nota de un ítem, sin mover las filas de la página. */
export function NoteDialog({ item, onChange, onClose, restoreFocusRef }: NoteDialogProps) {
  const id = useId();
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const open = item !== null;
  // En el móvil el diálogo va pegado abajo: se lo sube sobre el teclado en pantalla para que el texto y "Listo" se vean.
  const keyboard = useKeyboardInset(open);
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      variant="center"
      labelledBy={`${id}-titulo`}
      initialFocusRef={areaRef}
      restoreFocusRef={restoreFocusRef}
      style={keyboard ? { marginBottom: keyboard.bottom, maxHeight: keyboard.height - 12 } : undefined}
    >
      {/* El contenido solo existe con el diálogo abierto: cada apertura empieza con el cursor al final. */}
      {item && <NoteBody id={id} item={item} areaRef={areaRef} onChange={onChange} onClose={onClose} />}
    </ModalDialog>
  );
}

function NoteBody({
  id,
  item,
  areaRef,
  onChange,
  onClose,
}: {
  id: string;
  item: BuildItem;
  areaRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (note: string) => void;
  onClose: () => void;
}) {
  const length = pointLength(item.note);
  const { over, excess } = noteSummary(item.note);

  // El cursor al final del texto que ya había (el foco lo pone el diálogo al abrir).
  useEffect(() => {
    const area = areaRef.current;
    if (area) area.setSelectionRange(area.value.length, area.value.length);
  }, [areaRef]);

  return (
    <div className="flex max-h-full min-h-0 flex-col gap-3 p-4 max-[640px]:p-3">
      <h2 id={`${id}-titulo`} className="font-display text-lg leading-tight font-semibold wrap-anywhere">
        Nota de {item.name}
      </h2>
      <div className="flex min-h-0 flex-col">
        <div className="mb-1.5 flex justify-between gap-3 text-sm text-mute">
          <label htmlFor={`${id}-nota`}>Nota (opcional)</label>
          <span
            id={`${id}-cuenta`}
            className={`font-mono text-[13px] ${length > MAX_NOTE_LENGTH ? "text-(--admin-error)" : ""}`}
          >
            {length}/{MAX_NOTE_LENGTH}
          </span>
        </div>
        {/* Sin maxLength: cortaría en silencio un texto pegado. Al publicar se avisa si se pasa. */}
        <textarea
          ref={areaRef}
          id={`${id}-nota`}
          rows={5}
          value={item.note}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={`${id}-cuenta ${id}-aviso`}
          className={`block max-h-[40dvh] min-h-24 w-full min-w-0 resize-y rounded-xs border border-line-strong bg-hull px-3 py-2 text-ivory hover:border-brass ${FOCUS_RING}`}
        />
        <p id={`${id}-aviso`} className="mt-1.5 min-h-5 text-sm text-(--admin-error)">
          {over ? `La nota supera los ${MAX_NOTE_LENGTH} caracteres por ${excess}. Acortala para poder publicar.` : ""}
        </p>
      </div>
      <button type="button" onClick={onClose} className={`${PANEL_PRIMARY_BUTTON} flex-none`}>
        Listo
      </button>
    </div>
  );
}
