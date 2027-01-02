import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { BuildItem } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority } from "../interfaces/publish.interface";
import { MAX_NOTE_LENGTH, noteSummary } from "../utils/build-draft";
import { BUILD_PRIORITIES } from "../utils/publish-request";
import { BuildItemIcon } from "./BuildItemIcon";
import { IconButton } from "./IconButton";
import { TierSegmented } from "./TierSegmented";

const PRIORITIES = BUILD_PRIORITIES.map((priority) => ({
  value: priority,
  text: priority,
  name: `Prioridad ${priority}`,
}));

const HANDLE =
  "grid size-11 flex-none cursor-grab touch-none place-items-center rounded-xs border border-line text-soft select-none [-webkit-touch-callout:none] hover:border-brass hover:text-ivory aria-pressed:border-ivory aria-pressed:bg-ivory aria-pressed:text-void";

const NOTE_BUTTON = `relative inline-flex h-11 min-w-11 flex-none items-center justify-center gap-1.5 rounded-xs border border-line px-3 text-sm font-semibold text-soft scroll-mb-44 hover:border-brass hover:text-ivory max-[560px]:w-11 max-[560px]:px-0 ${FOCUS_RING}`;

/** Lo que la manija necesita para arrastrar con el puntero o con el teclado. */
export interface HandleProps {
  lifted: boolean;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  /** Solo el clic del teclado (Espacio o Enter): el del mouse ya se resolvió al arrastrar. */
  onKeyboardToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

interface BuildRowProps {
  kind: BuildKind;
  item: BuildItem;
  /** Puesto en toda la lista (desde 1) y cuántos ítems hay. */
  place: number;
  total: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** Con "Cambiar varios a la vez" activo, la manija se cambia por una casilla. */
  selection: { checked: boolean; onChange: (checked: boolean) => void } | null;
  handle: HandleProps;
  /** Abre el mini modal de la nota; recibe el botón, para devolverle el foco al cerrar. */
  onEditNote: (button: HTMLButtonElement) => void;
  onPriority: (priority: BuildPriority) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}

/** Un cono o set elegido, con su manija, su orden, su prioridad y su nota. */
export function BuildRow({
  kind,
  item,
  place,
  total,
  canMoveUp,
  canMoveDown,
  selection,
  handle,
  onEditNote,
  onPriority,
  onMove,
  onRemove,
}: BuildRowProps) {
  const summary = noteSummary(item.note);
  return (
    <li
      data-build-item={item.id}
      data-id={item.id}
      data-box="row"
      data-priority={item.priority}
      data-flip={`row-${kind}-${item.id}`}
      className={`relative -mx-2 border-b border-line px-2 py-4 data-dragging:z-10 data-dragging:cursor-grabbing data-dragging:bg-hull-2 data-dragging:outline data-dragging:outline-brass ${
        handle.lifted ? "z-10 bg-hull-2 outline outline-brass" : ""
      }`}
    >
      <div
        role="group"
        aria-label={item.name}
        className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 max-[560px]:gap-x-2"
      >
        <div className="flex min-w-0 flex-[1_1_220px] items-center gap-3 max-[560px]:gap-2">
          {selection ? (
            <label className="relative grid size-11 flex-none cursor-pointer place-items-center has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-brass">
              <input
                type="checkbox"
                checked={selection.checked}
                onChange={(event) => selection.onChange(event.target.checked)}
                className="peer absolute size-px opacity-0"
              />
              <span
                aria-hidden="true"
                className="grid size-6 place-items-center rounded-xs border-[1.5px] border-line-strong bg-void peer-checked:border-brass peer-checked:bg-brass"
              >
                <svg
                  viewBox="0 0 18 18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`size-4 fill-none stroke-void stroke-[2.4] ${selection.checked ? "" : "opacity-0"}`}
                >
                  <path d="M3 9.5l4 4 8-9" />
                </svg>
              </span>
              <span className="sr-only">Elegir {item.name}</span>
            </label>
          ) : (
            <button
              type="button"
              data-handle={item.id}
              aria-pressed={handle.lifted}
              aria-label={`Reordenar ${item.name}, puesto ${place} de ${total}, prioridad ${item.priority}`}
              title="Arrastrá para mover. Con teclado: Espacio para levantar, flechas para mover, Espacio para soltar, Escape para cancelar."
              onPointerDown={handle.onPointerDown}
              onKeyDown={handle.onKeyDown}
              onClick={(event: MouseEvent<HTMLButtonElement>) => {
                if (event.detail === 0) handle.onKeyboardToggle();
              }}
              onContextMenu={(event) => event.preventDefault()}
              className={`${HANDLE} ${FOCUS_RING}`}
            >
              <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[18px] fill-current">
                <circle cx="6.5" cy="4" r="1.5" />
                <circle cx="11.5" cy="4" r="1.5" />
                <circle cx="6.5" cy="9" r="1.5" />
                <circle cx="11.5" cy="9" r="1.5" />
                <circle cx="6.5" cy="14" r="1.5" />
                <circle cx="11.5" cy="14" r="1.5" />
              </svg>
            </button>
          )}
          <span aria-hidden="true" className="min-w-[3.2ch] flex-none text-right font-mono text-[15px] font-semibold text-mute tabular-nums">
            {place}.
          </span>
          <BuildItemIcon icon={item.icon} />
          <span className="min-w-0 flex-1">
            <b className="block leading-[1.25] wrap-anywhere">{item.name}</b>
            {summary.has && (
              <span
                className={`mt-0.5 flex max-w-full items-center gap-1.5 text-[13px] ${
                  summary.over ? "font-semibold text-(--admin-error)" : "text-soft"
                }`}
              >
                {summary.over && (
                  <svg
                    viewBox="0 0 18 18"
                    aria-hidden="true"
                    strokeLinecap="round"
                    className="size-4 flex-none fill-none stroke-current stroke-[1.8]"
                  >
                    <path d="M9 2v8M9 14.5v.5" />
                  </svg>
                )}
                <span className="min-w-0 truncate">
                  {summary.over
                    ? `La nota supera los ${MAX_NOTE_LENGTH} caracteres: ${summary.length}/${MAX_NOTE_LENGTH}`
                    : `“${summary.line}”`}
                </span>
              </span>
            )}
          </span>
        </div>
        <TierSegmented
          label="Prioridad"
          value={item.priority}
          options={PRIORITIES}
          onChange={onPriority}
          className="inline-flex flex-none"
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            data-note-button
            aria-haspopup="dialog"
            title={summary.has ? "Editar nota" : "Nota"}
            onClick={(event) => onEditNote(event.currentTarget)}
            className={NOTE_BUTTON}
          >
            <svg
              viewBox="0 0 18 18"
              aria-hidden="true"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-[18px] flex-none fill-none stroke-current stroke-[1.8]"
            >
              <path d="M3 4h12M3 9h12M3 14h7" />
            </svg>
            <span aria-hidden="true" className="max-[560px]:hidden">
              {summary.has ? "Editar nota" : "Nota"}
            </span>
            {summary.has && (
              <i
                aria-hidden="true"
                className={`absolute top-1.5 right-1.5 size-[7px] rotate-45 ${summary.over ? "bg-(--admin-error)" : "bg-brass"}`}
              />
            )}
            <span className="sr-only">
              {summary.has ? "Editar nota" : "Nota"} de {item.name}
              {summary.over ? `, supera los ${MAX_NOTE_LENGTH} caracteres` : summary.has ? " (tiene nota)" : ""}
            </span>
          </button>
          <IconButton icon="up" label="Subir un puesto" inactive={!canMoveUp} onClick={() => onMove(-1)} />
          <IconButton icon="down" label="Bajar un puesto" inactive={!canMoveDown} onClick={() => onMove(1)} />
          <IconButton icon="close" label={`Quitar ${item.name}`} onClick={onRemove} />
        </div>
      </div>
    </li>
  );
}
