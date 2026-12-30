"use client";

import { type ReactNode, type RefObject, useId, useRef } from "react";
import { ModalDialog } from "../../../core/components/ModalDialog";
import { Notice } from "../../../core/components/Notice";
import { Spinner } from "../../../core/components/StatusIcons";
import { DANGER_BUTTON, PRIMARY_BUTTON } from "../../../core/utils/form-ui";
import { TrashIcon, UnlinkIcon } from "./GameIcons";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  icon: "trash" | "unlink";
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  /** Dónde vuelve el foco: quien abrió el diálogo puede ya no existir (un ítem de un menú). */
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Confirmación de una acción que borra datos: "Cancelar" es la salida cómoda (principal, con el foco al
 * abrir) y la acción que borra queda separada, con borde de error, ícono y texto.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  pendingLabel,
  icon,
  pending,
  error,
  onConfirm,
  onCancel,
  restoreFocusRef,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <ModalDialog
      open={open}
      role="alertdialog"
      variant="center"
      labelledBy={titleId}
      describedBy={descriptionId}
      initialFocusRef={cancelRef}
      restoreFocusRef={restoreFocusRef}
      // Con la operación en curso no se cierra: la respuesta tiene que llegar a una pantalla que la espere.
      onClose={() => {
        if (!pending) onCancel();
      }}
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id={titleId} className="font-display text-xl leading-tight font-semibold text-balance">
          {title}
        </h2>
        <div id={descriptionId} className="text-[15px] leading-normal text-soft">
          {children}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-col gap-5">
          <button ref={cancelRef} type="button" disabled={pending} onClick={onCancel} className={PRIMARY_BUTTON}>
            Cancelar
          </button>
          <button type="button" aria-busy={pending} disabled={pending} onClick={onConfirm} className={DANGER_BUTTON}>
            {pending ? <Spinner /> : icon === "trash" ? <TrashIcon /> : <UnlinkIcon />}
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
