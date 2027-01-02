"use client";

import { useEffect, useId, useRef } from "react";
import { PANEL_BUTTON, PANEL_PRIMARY_BUTTON } from "../utils/ui";

export interface ConfirmCopy {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
}

interface ConfirmDialogProps extends ConfirmCopy {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ACTION_WRAP = "max-[701px]:flex-1 max-[701px]:whitespace-normal";

/**
 * Confirmación modal sobre `<dialog>`. Con `showModal()` el navegador ya atrapa el foco y lo
 * devuelve al cerrar; el scroll del fondo lo bloquea globals.css.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      // El navegador puede cerrarlo sin permitir cancelar (Escape repetido).
      onClose={() => {
        if (open && !dialogRef.current?.open) onCancel();
      }}
      // El relleno va en el hijo: así solo el clic en el fondo apunta al propio diálogo.
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      className="m-auto max-h-[min(760px,calc(100vh-24px))] w-[min(560px,calc(100vw-24px))] border border-line-strong bg-hull text-ivory backdrop:bg-[#05060e]/78"
    >
      <div className="p-[22px]">
        <h2 id={titleId} className="mb-2.5 font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">
          {title}
        </h2>
        <p id={descriptionId} className="text-soft">
          {description}
        </p>
        <div className="mt-[22px] flex flex-wrap justify-end gap-2.5">
          <button ref={cancelRef} type="button" onClick={onCancel} className={`${PANEL_BUTTON} ${ACTION_WRAP}`}>
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={`${PANEL_PRIMARY_BUTTON} ${ACTION_WRAP}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
