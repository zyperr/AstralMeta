"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { PATCH_MAX_LENGTH, type PublishNotice, type PublishState } from "../utils/publish.utils";
import { ConfirmDialog, type ConfirmCopy } from "../../../core/components/ConfirmDialog";
import { PANEL_BUTTON, PANEL_PRIMARY_BUTTON } from "./panel-ui";
import "../styles/panel.css";
import "../styles/publish-bar.css";

/** Deshacer de la barra: lo pasa el editor que lleva un historial. Los demás editores no lo pasan y la barra queda igual. */
export interface PublishBarUndo {
  /** Qué se va a deshacer, o null si no hay nada. */
  label: string | null;
  onUndo: () => void;
}

/** Rehacer de la barra, al lado de Deshacer. Solo icono: el nombre accesible dice qué se va a rehacer. */
export interface PublishBarRedo {
  label: string | null;
  onRedo: () => void;
}

/** Las entrega `usePublishDraft` en `bar`. */
export interface PublishBarProps {
  patch: string;
  patchInvalid: boolean;
  patchRef: RefObject<HTMLInputElement | null>;
  publishRef: RefObject<HTMLButtonElement | null>;
  status: PublishState;
  dirty: boolean;
  publishing: boolean;
  notice: PublishNotice | null;
  confirm: (ConfirmCopy & { onConfirm: () => void }) | null;
  onPatchChange: (patch: string) => void;
  onPublish: () => void;
  onDiscard: () => void;
  onReload: () => void;
  onCloseConfirm: () => void;
}

const ROW =
  "mx-auto flex w-full max-w-[1240px] flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 max-[701px]:gap-x-2.5 max-[701px]:gap-y-2";

/** Barra fija de los editores. `children` son acciones sobre lo elegido y se muestran arriba; `detail` acompaña al estado. */
export function PublishBar({
  patch,
  patchInvalid,
  patchRef,
  publishRef,
  status,
  dirty,
  publishing,
  notice,
  confirm,
  onPatchChange,
  onPublish,
  onDiscard,
  onReload,
  onCloseConfirm,
  detail,
  undo,
  redo,
  children,
}: PublishBarProps & { detail?: string; undo?: PublishBarUndo; redo?: PublishBarRedo; children?: ReactNode }) {
  const noticeId = useId();
  const hasSlot = Boolean(children);

  return (
    <div
      data-publish-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-hull-2 pb-[env(safe-area-inset-bottom)] text-ivory"
    >
      {hasSlot && (
        <div className="border-b border-line">
          <div className={`${ROW} py-2.5`}>{children}</div>
        </div>
      )}
      <div className={`${ROW} py-2.5 ${hasSlot && !notice ? "max-[701px]:py-0" : "max-[701px]:py-2"}`}>
        {/* Siempre montado para que el lector de pantalla anuncie el texto cuando aparece. */}
        <div className={notice ? "flex basis-full flex-wrap items-center gap-x-3.5 gap-y-2 py-0.5" : "sr-only"}>
          {notice && (
            <svg
              viewBox="0 0 18 18"
              aria-hidden="true"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`size-[22px] shrink-0 fill-none stroke-[1.8] ${
                notice.tone === "error" ? "stroke-(--admin-error)" : "stroke-brass"
              }`}
            >
              <path d={notice.tone === "error" ? "M9 2v8M9 14.5v.5" : "M3 9.5l4 4 8-9"} />
            </svg>
          )}
          {/* Con altura máxima: un error largo no debe tapar el editor. */}
          <p
            id={noticeId}
            aria-live="polite"
            className="max-h-[30vh] min-w-0 flex-[1_1_200px] overflow-y-auto wrap-anywhere"
          >
            {notice?.text}
          </p>
          {notice?.action === "login" && (
            <a href="/admin/login" target="_blank" rel="noopener" className={PANEL_BUTTON}>
              Iniciar sesión<span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          )}
          {notice?.action === "reload" && (
            <button type="button" onClick={onReload} className={PANEL_BUTTON}>
              Cargar la versión nueva
            </button>
          )}
        </div>

        {/* En pantallas angostas las acciones del hueco ocupan el lugar de esta fila. */}
        <div className={`contents ${hasSlot ? "max-[701px]:hidden" : ""}`}>
          <p className="min-w-0 flex-[1_1_180px] text-[15px] text-mute max-[701px]:order-first max-[701px]:basis-full max-[701px]:text-sm">
            {dirty ? <b className="font-semibold text-ivory">{status}</b> : status}
            {detail && ` · ${detail}`}
          </p>
          {undo && (
            <button
              type="button"
              data-undo-button
              onClick={undo.onUndo}
              aria-disabled={!undo.label}
              aria-label={undo.label ? `Deshacer: ${undo.label}` : "Deshacer"}
              title={undo.label ? `Deshacer: ${undo.label} (Ctrl+Z)` : "No hay nada para deshacer"}
              className={`${PANEL_BUTTON} max-w-full min-w-0 flex-none gap-2 px-3 max-[701px]:max-w-[40%] aria-disabled:cursor-default aria-disabled:border-line aria-disabled:text-faint aria-disabled:hover:bg-transparent`}
            >
              <svg
                viewBox="0 0 18 18"
                aria-hidden="true"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-[18px] flex-none fill-none stroke-current stroke-[1.8]"
              >
                <path d="M7 4L3 8l4 4M3 8h8a4 4 0 010 8H8" />
              </svg>
              <span className="flex min-w-0 flex-col items-start text-left leading-tight">
                <span className="text-sm font-semibold">Deshacer</span>
                {undo.label && (
                  <span className="max-w-full truncate text-xs font-normal text-mute min-[702px]:max-w-56">
                    {undo.label}
                  </span>
                )}
              </span>
            </button>
          )}
          {redo && (
            <button
              type="button"
              data-redo-button
              onClick={redo.onRedo}
              aria-disabled={!redo.label}
              aria-label={redo.label ? `Rehacer: ${redo.label}` : "Rehacer"}
              title={redo.label ? `Rehacer: ${redo.label} (Ctrl+Shift+Z)` : "No hay nada para rehacer"}
              className={`${PANEL_BUTTON} size-11 flex-none px-0 aria-disabled:cursor-default aria-disabled:border-line aria-disabled:text-faint aria-disabled:hover:bg-transparent`}
            >
              <svg
                viewBox="0 0 18 18"
                aria-hidden="true"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-[18px] flex-none fill-none stroke-current stroke-[1.8]"
              >
                <path d="M11 4l4 4-4 4M15 8H7a4 4 0 000 8h3" />
              </svg>
            </button>
          )}
          <label className="flex items-center gap-2.5">
            <span className="max-[701px]:text-sm">Parche</span>
            <input
              ref={patchRef}
              name="parche"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="3.8"
              maxLength={PATCH_MAX_LENGTH}
              value={patch}
              onChange={(event) => onPatchChange(event.target.value)}
              aria-invalid={patchInvalid}
              aria-describedby={patchInvalid ? noticeId : undefined}
              className={`h-11 w-[84px] min-w-0 rounded-xs border border-line-strong bg-hull px-3 font-mono text-base text-ivory placeholder:text-faint hover:border-brass aria-invalid:border-(--admin-error) ${FOCUS_RING}`}
            />
          </label>
          {dirty && (
            <button type="button" onClick={onDiscard} aria-disabled={publishing} className={PANEL_BUTTON}>
              Descartar
            </button>
          )}
          {/* aria-disabled y no disabled: el botón no debe perder el foco. */}
          <button
            ref={publishRef}
            type="button"
            onClick={onPublish}
            aria-disabled={!dirty || publishing}
            className={`${PANEL_PRIMARY_BUTTON} max-[701px]:flex-1`}
          >
            {publishing ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        cancelLabel={confirm?.cancelLabel ?? ""}
        onConfirm={() => {
          onCloseConfirm();
          confirm?.onConfirm();
        }}
        onCancel={onCloseConfirm}
      />
    </div>
  );
}
