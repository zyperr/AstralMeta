"use client";

import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { GuardedLink } from "../../../core/components/UnsavedChanges";
import { OkIcon, Spinner, WarnIcon } from "../../../core/components/StatusIcons";
import { PRIMARY_BUTTON } from "../../../core/utils/form-ui";
import { FOCUS_RING } from "../../../core/utils/ui";
import { type EditorIssue, withSlotIssues } from "../utils/editor-issues";
import type { EditorSlotId } from "../utils/slots";
import { ArrowIcon } from "./GameIcons";

export type SaveStatus = "dirty" | "saved" | "new" | "clean";

export interface SaveState {
  status: SaveStatus;
  saving: boolean;
  /** Texto del último error al guardar (sin la lista de problemas del servidor, que va en `issues`); el borrador sigue intacto. */
  error: string | null;
  /** El último intento falló: el botón dice "Reintentar guardado". */
  retry: boolean;
  /** Con la sesión vencida: adónde iniciar sesión sin salir del editor (en otra pestaña). */
  loginHref: string | null;
  /** El personaje cambió en otra pestaña o con una sincronización: recargar para ver la versión nueva. */
  onReload?: (() => void) | null;
  issues: readonly EditorIssue[];
  /** Hay piezas que el catálogo no tiene: guardar las perdería (punto 1). */
  blocked: boolean;
  /** El aviso de problemas está plegado a una línea (L18). */
  folded: boolean;
  /** Enlace "Ver en Mis personajes" tras guardar (L16). */
  savedHref: string | null;
}

interface SaveBarProps extends SaveState {
  onSave: () => void;
  onGoto: (issue: EditorIssue) => void;
  onFold: (folded: boolean) => void;
  issuesRef: RefObject<HTMLDivElement | null>;
  savedRef: RefObject<HTMLDivElement | null>;
  errorRef: RefObject<HTMLDivElement | null>;
}

const STATUS_TAG: Record<SaveStatus, { text: string; tone: string }> = {
  dirty: { text: "Sin guardar", tone: "text-ivory" },
  saved: { text: "Guardado", tone: "text-soft" },
  new: { text: "Nada guardado todavía", tone: "text-mute" },
  clean: { text: "Sin cambios", tone: "text-mute" },
};

const plural = (n: number) => (n === 1 ? "1 cosa" : `${n} cosas`);

/**
 * El botón de guardar: activo salvo mientras guarda o cuando no hay nada que guardar. Tras guardar dice "Guardado";
 * sobre algo ya guardado y sin tocar (`clean`, por ejemplo al recargar) dice "Sin cambios". Un personaje nuevo
 * (`new`) se puede guardar siempre, y un reintento o un problema también dejan el botón activo.
 */
export function SaveButton({ status, saving, retry, issues, onSave }: Pick<SaveBarProps, "status" | "saving" | "retry" | "issues" | "onSave">) {
  const done = (status === "saved" || status === "clean") && !retry && issues.length === 0;
  return (
    <>
      <button
        type="button"
        aria-disabled={saving || done}
        aria-describedby={done ? "save-done" : undefined}
        onClick={() => {
          if (!saving && !done) onSave();
        }}
        className={`${PRIMARY_BUTTON} aria-disabled:cursor-default aria-disabled:border-line aria-disabled:bg-hull aria-disabled:text-soft aria-disabled:hover:border-line aria-disabled:hover:bg-hull`}
      >
        {saving ? <Spinner /> : done ? <OkIcon /> : null}
        {saving ? "Guardando…" : done ? (status === "clean" ? "Sin cambios" : "Guardado") : retry ? "Reintentar guardado" : "Guardar personaje"}
      </button>
      {done && (
        <span id="save-done" className="sr-only">
          No hay cambios nuevos para guardar.
        </span>
      )}
    </>
  );
}

/** La barra fija de guardado del editor: avisos arriba, con alto máximo, y el botón abajo. */
export function SaveBar(props: SaveBarProps) {
  const { status, saving, error, retry, loginHref, onReload, issues, blocked, folded, savedHref, onSave, onGoto, onFold, issuesRef, savedRef, errorRef } = props;
  const tag = STATUS_TAG[status];
  const barRef = useRef<HTMLDivElement>(null);

  // Publica la altura de la barra: el panel de escritorio y el pie de la página la descuentan.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--save-bar-h", `${bar.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--save-bar-h");
    };
  }, []);

  return (
    <div
      ref={barRef}
      data-save-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-hull-2 pb-[env(safe-area-inset-bottom)] text-ivory"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2.5 px-4 py-3">
        {/* Con altura máxima: un aviso largo no debe tapar el editor. */}
        <div className="flex max-h-[38dvh] flex-col gap-2.5 overflow-y-auto overscroll-contain">
          {savedHref && status === "saved" && (
            <div ref={savedRef} role="status" tabIndex={-1} className="flex items-start gap-2.5 border-l-2 border-brass bg-hull px-3 py-2 text-sm leading-normal outline-none">
              <OkIcon className="mt-0.5 size-4 shrink-0 text-brass" />
              <span>
                Guardado. Quedó como personaje a mano.
                <br />
                <GuardedLink href={savedHref} className={`inline-flex min-h-12 items-center gap-1 font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}>
                  Ver en Mis personajes
                  <ArrowIcon direction="right" className="size-4" />
                </GuardedLink>
              </span>
            </div>
          )}

          {error && (
            <div ref={errorRef} role="alert" tabIndex={-1} className="flex items-start gap-2.5 border-l-2 border-error bg-hull px-3 py-2 text-sm leading-normal outline-none">
              <WarnIcon className="mt-0.5 size-4 shrink-0 text-error" />
              <span>
                {error}
                {loginHref && (
                  <>
                    {" "}
                    <a href={loginHref} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-12 items-center font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}>
                      Iniciar sesión en otra pestaña
                    </a>
                  </>
                )}
                {onReload && (
                  <>
                    <br />
                    <ReloadButton onReload={onReload} />
                  </>
                )}
              </span>
            </div>
          )}

          {issues.length > 0 &&
            (folded ? (
              <button
                type="button"
                aria-expanded={false}
                onClick={() => onFold(false)}
                className={`flex min-h-12 items-center gap-2.5 border border-error px-3 text-left text-sm ${FOCUS_RING}`}
              >
                <WarnIcon className="size-4 shrink-0 text-error" />
                <span className="flex-1">{plural(issues.length)} por corregir</span>
                <b className="font-semibold">Ver</b>
              </button>
            ) : (
              <div ref={issuesRef} role="alert" tabIndex={-1} className="flex items-start gap-2.5 border-l-2 border-error bg-hull px-3 py-2 text-sm leading-normal outline-none">
                <WarnIcon className="mt-0.5 size-4 shrink-0 text-error" />
                <div className="min-w-0 flex-1">
                  <b className="font-semibold">No se puede guardar todavía.</b> Corregí {issues.length === 1 ? "esto" : `estas ${issues.length} cosas`}:
                  {blocked && (
                    <p className="mt-1 text-soft">
                      Hay piezas que AstralMeta todavía no conoce y el personaje no se puede guardar con ellas. Cambiá esas piezas o quitalas, o esperá a que estén en el catálogo.
                    </p>
                  )}
                  <ul className="mt-1 flex flex-col">
                    {issues.map((issue) => (
                      <li key={`${issue.campo}-${issue.mensaje}`}>
                        <button
                          type="button"
                          onClick={() => onGoto(issue)}
                          className={`min-h-12 w-full text-left font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}
                        >
                          {issue.mensaje}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  aria-expanded
                  aria-label="Ocultar lo que falta corregir"
                  onClick={() => onFold(true)}
                  className={`grid size-12 shrink-0 place-items-center border border-line-strong ${FOCUS_RING}`}
                >
                  <ArrowIcon direction="right" className="size-4 rotate-90" />
                </button>
              </div>
            ))}
        </div>

        <div className="flex items-center gap-3">
          <span className={`hidden shrink-0 text-sm sm:inline ${tag.tone}`}>{tag.text}</span>
          <SaveButton status={status} saving={saving} retry={retry} issues={issues} onSave={onSave} />
        </div>
      </div>
    </div>
  );
}

const LINK_BUTTON = `inline-flex min-h-12 items-center gap-1 font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`;

/** "Recargar la página": pide confirmar si hay cambios, así que lo editado no se pierde sin avisar. */
function ReloadButton({ onReload }: { onReload: () => void }) {
  return (
    <button type="button" onClick={onReload} className={LINK_BUTTON}>
      Recargar la página
    </button>
  );
}

interface SheetNoticesProps extends Pick<SaveState, "issues" | "error" | "loginHref" | "savedHref" | "onReload"> {
  /** La ranura abierta: sus problemas se leen acá mismo. */
  slot: EditorSlotId;
  /** Cierra la hoja y muestra la lista completa en la barra. */
  onShowIssues: () => void;
}

/** Los avisos de la barra, resumidos en el pie de la hoja del móvil: con la hoja abierta la barra no se ve. */
export function SheetNotices({ slot, issues, error, loginHref, savedHref, onReload, onShowIssues }: SheetNoticesProps) {
  if (!error && !savedHref && issues.length === 0) return null;
  const link = `inline-flex min-h-12 items-center gap-1 font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`;
  return (
    <div className="flex max-h-[24dvh] flex-col gap-2 overflow-y-auto overscroll-contain text-sm leading-normal">
      {error && (
        <div role="alert">
          <p>{error}</p>
          {loginHref && (
            <a href={loginHref} target="_blank" rel="noopener noreferrer" className={link}>
              Iniciar sesión en otra pestaña
            </a>
          )}
          {onReload && <ReloadButton onReload={onReload} />}
        </div>
      )}
      {savedHref && (
        <div role="status">
          <GuardedLink href={savedHref} className={link}>
            Ver en Mis personajes
            <ArrowIcon direction="right" className="size-4" />
          </GuardedLink>
        </div>
      )}
      {issues.length > 0 && (
        <>
          {withSlotIssues(issues, slot).map((issue) => (
            <p key={`${issue.campo}-${issue.mensaje}`}>{issue.mensaje}</p>
          ))}
          <button type="button" onClick={onShowIssues} className={`flex min-h-12 shrink-0 items-center gap-2.5 border border-error px-3 text-left ${FOCUS_RING}`}>
            <WarnIcon className="size-4 shrink-0 text-error" />
            <span className="flex-1">{plural(issues.length)} por corregir</span>
            <b className="font-semibold">Ver</b>
          </button>
        </>
      )}
    </div>
  );
}

/** Para la hoja del móvil: cubre la barra fija, así que repite el botón y los avisos. */
export function SaveFooter({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-hull-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>;
}
