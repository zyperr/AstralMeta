"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { PathId } from "../../../core/utils/game.meta";
import { useRowDrag } from "../hooks/useRowDrag";
import type { BuildDraft, BuildItem, CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority } from "../interfaces/publish.interface";
import {
  addedRecord,
  addItems,
  applyUndo,
  canMove,
  MAX_BUILD_ITEMS,
  moveItem,
  moveItemTo,
  movedRecord,
  placementOf,
  removedRecord,
  removeItems,
  setItemNote,
  setItemPriority,
  setItemsPriority,
  type Placement,
  type UndoRecord,
} from "../utils/build-draft";
import { stepPlacement } from "../utils/build-drag";
import { marksToEntries, unmarkAll, type Marks } from "../utils/build-marks";
import { undoOutcome, undoSummary, type SectionNouns } from "../utils/build-undo-text";
import { playFlip, snapshotFlip } from "../utils/list-flip";
import { BUILD_PRIORITIES } from "../utils/publish-request";
import { nextFocusId } from "../utils/tier-draft";
import { BuildPicker } from "./BuildPicker";
import { BuildRow } from "./BuildRow";
import { PANEL_BUTTON } from "./panel-ui";

const plural = (total: number, one: string, many: string) => (total === 1 ? one : many);

const BULK_PRIORITY =
  "h-11 min-w-11 border-l border-line px-2 font-display text-[15px] leading-tight font-semibold text-mute first:border-l-0 hover:text-ivory focus-visible:z-10 aria-disabled:cursor-default aria-disabled:text-faint aria-disabled:[background:repeating-linear-gradient(135deg,transparent_0_5px,var(--color-line)_5px_6px)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass";

interface BuildListProps {
  kind: BuildKind;
  title: string;
  nouns: SectionNouns;
  draft: BuildDraft;
  catalog: readonly CatalogItem[];
  path?: { id: PathId; label: string };
  marks: Marks;
  defaultPriority: BuildPriority;
  undo: UndoRecord | null;
  /** Ids de las filas con la nota abierta. Vive en el editor para que vaciar o descartar la suelte. */
  openNotes: number[];
  onOpenNotes: (ids: number[]) => void;
  onChange: (next: BuildDraft) => void;
  onMarks: (next: Marks) => void;
  onDefaultPriority: (priority: BuildPriority) => void;
  onUndo: (record: UndoRecord | null) => void;
  onError: (text: string) => void;
  onAnnounce: (text: string) => void;
}

/** Una sección de la build (conos, sets u ornamentos): sus filas por prioridad y el modal para agregar. */
export function BuildList({
  kind,
  title,
  nouns,
  draft,
  catalog,
  path,
  marks,
  defaultPriority,
  undo,
  openNotes,
  onOpenNotes,
  onChange,
  onMarks,
  onDefaultPriority,
  onUndo,
  onError,
  onAnnounce,
}: BuildListProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [multi, setMulti] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [lifted, setLifted] = useState<{ id: number; before: BuildDraft } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const items = draft.items[kind];
  const selecting = multi && items.length > 1;
  const chosen = picked.filter((pickedId) => items.some((item) => item.id === pickedId));
  const liftedId = lifted && items.some((item) => item.id === lifted.id) ? lifted.id : null;
  const marked = marks[kind].length;

  const nameOf = (itemId: number) =>
    items.find((item) => item.id === itemId)?.name ??
    (undo?.type === "remove" ? undo.removed.find(({ item }) => item.id === itemId)?.item.name : undefined) ??
    "";
  const placeText = (from: BuildDraft, itemId: number) => {
    const list = from.items[kind];
    return `puesto ${list.findIndex((current) => current.id === itemId) + 1} de ${list.length}`;
  };
  const describe = (from: BuildDraft, itemId: number) => {
    const item = from.items[kind].find((current) => current.id === itemId);
    return `${item?.name ?? ""}, ${placeText(from, itemId)}, prioridad ${item?.priority ?? ""}`;
  };

  /**
   * Aplica un cambio con la lista animada (FLIP). Mover una fila en el documento puede quitarle el foco:
   * se le devuelve. `inside` corre en la misma actualización, para que el cambio y lo que depende de él
   * (deshacer, selección) se dibujen juntos.
   */
  const animated = (next: BuildDraft, inside?: () => void) => {
    const list = listRef.current;
    const focused = document.activeElement;
    const first = list ? snapshotFlip(list) : null;
    flushSync(() => {
      onChange(next);
      // Una fila que ya no está no deja su nota abierta: si vuelve (deshacer), vuelve plegada.
      const still = openNotes.filter((noteId) => next.items[kind].some((item) => item.id === noteId));
      if (still.length !== openNotes.length) onOpenNotes(still);
      inside?.();
    });
    if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    if (list && first) playFlip(list, first);
  };

  const focusRow = (itemId: number | undefined) => {
    const target =
      itemId === undefined
        ? null
        : listRef.current?.querySelector<HTMLElement>(`[data-build-item="${itemId}"] button`);
    (target ?? toggleRef.current)?.focus();
  };

  const changePriority = (item: BuildItem, priority: BuildPriority) => {
    const next = setItemPriority(draft, kind, item.id, priority);
    if (next === draft) return;
    animated(next, () => onUndo(null));
    onAnnounce(`${item.name} pasó a prioridad ${priority}, ${placeText(next, item.id)}`);
  };

  const move = (item: BuildItem, delta: -1 | 1) => {
    const next = moveItem(draft, kind, item.id, delta);
    if (next === draft) return;
    animated(next, () => onUndo(null));
    onAnnounce(`${item.name}, ${placeText(next, item.id)}`);
  };

  const remove = (item: BuildItem) => {
    const neighbor = nextFocusId(
      items.map((current) => current.id),
      item.id,
    );
    animated(removeItems(draft, kind, [item.id]), () => onUndo(removedRecord(draft, kind, [item.id])));
    focusRow(neighbor ?? undefined);
    onAnnounce(`${item.name} quitado. Hay un botón Deshacer.`);
  };

  // --- Arrastrar con el puntero ---
  const dropRow = (itemId: number, from: Placement, to: Placement) => {
    const next = moveItemTo(draft, kind, itemId, to);
    onChange(next);
    const crossed = from.priority !== to.priority;
    onUndo(crossed ? movedRecord(draft, next, kind, itemId) : null);
    onAnnounce(`${describe(next, itemId)}.${crossed ? " Hay un botón Deshacer." : ""}`);
  };
  const drag = useRowDrag(
    { list: listRef, slot: slotRef, tip: tipRef },
    {
      enabled: !selecting,
      total: items.length,
      placementOf: (itemId) => placementOf(draft, kind, itemId),
      nameOf,
      onDrop: dropRow,
      announce: onAnnounce,
    },
  );

  // --- Arrastrar con el teclado: Espacio levanta, flechas mueven, Espacio suelta, Escape cancela ---
  const commitLift = () => {
    if (!lifted) return;
    const record = movedRecord(lifted.before, draft, kind, lifted.id);
    setLifted(null);
    if (record) onUndo(record);
    onAnnounce(`Soltaste ${describe(draft, lifted.id)}.${record ? " Hay un botón Deshacer." : ""}`);
  };
  const cancelLift = () => {
    if (!lifted) return;
    const origin = placementOf(lifted.before, kind, lifted.id);
    setLifted(null);
    if (origin) animated(moveItemTo(draft, kind, lifted.id, origin));
    onAnnounce(`Cancelaste. ${describe(origin ? lifted.before : draft, lifted.id)}.`);
  };
  const stepLift = (direction: -1 | 1) => {
    if (liftedId === null) return;
    const to = stepPlacement(items, liftedId, direction);
    if (!to) {
      onAnnounce(`${nameOf(liftedId)} ya está ${direction < 0 ? "primero" : "último"}.`);
      return;
    }
    const crossed = to.priority !== items.find((item) => item.id === liftedId)?.priority;
    const next = moveItemTo(draft, kind, liftedId, to);
    animated(next);
    onAnnounce(`${crossed ? `Pasa a prioridad ${to.priority}. ` : ""}${describe(next, liftedId)}.`);
  };
  const toggleLift = (itemId: number) => {
    if (liftedId === itemId) {
      commitLift();
      return;
    }
    setLifted({ id: itemId, before: draft });
    onAnnounce(
      `Levantaste ${describe(draft, itemId)}. Flecha arriba o abajo para mover, Espacio para soltar, Escape para cancelar.`,
    );
  };
  const onHandleKey = (itemId: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (liftedId !== itemId) return;
    if (event.key === "Escape") {
      event.preventDefault();
      cancelLift();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      stepLift(event.key === "ArrowUp" ? -1 : 1);
    } else if (event.key === "Tab") {
      commitLift();
    }
  };
  // Tocar en cualquier otro lado suelta la fila levantada con el teclado.
  useEffect(() => {
    if (liftedId === null) return;
    const onPointerDown = (event: PointerEvent) => {
      const onHandle = event.target instanceof Element && event.target.closest(`[data-handle="${liftedId}"]`);
      if (!onHandle) commitLift();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
    // Sin dependencias: commitLift se rehace en cada render con el borrador de ese momento.
  });

  // --- Cambiar varios a la vez ---
  const toggleMulti = () => {
    setMulti(!selecting);
    setPicked([]);
  };
  const pickAll = () => {
    const all = chosen.length === items.length;
    setPicked(all ? [] : items.map((item) => item.id));
    onAnnounce(`${all ? 0 : items.length} elegidos.`);
  };
  const bulkPriority = (priority: BuildPriority) => {
    if (chosen.length === 0) {
      onAnnounce("Elegí al menos uno para cambiar su prioridad.");
      return;
    }
    const ids = items.filter((item) => chosen.includes(item.id)).map((item) => item.id);
    const next = setItemsPriority(draft, kind, ids, priority);
    if (next === draft) {
      onAnnounce(`Los ${chosen.length} elegidos ya estaban en prioridad ${priority}.`);
      return;
    }
    animated(next, () => onUndo(null));
    onAnnounce(`${chosen.length} ${plural(chosen.length, "pasó", "pasaron")} a prioridad ${priority}.`);
  };
  const bulkRemove = () => {
    if (chosen.length === 0) {
      onAnnounce("Elegí al menos uno para quitar.");
      return;
    }
    const record = removedRecord(draft, kind, chosen);
    animated(removeItems(draft, kind, chosen), () => {
      onUndo(record);
      setPicked([]);
    });
    toggleRef.current?.focus();
    onAnnounce(`Quitaste ${chosen.length} ${chosen.length === 1 ? nouns.singular : nouns.plural}. Hay un botón Deshacer.`);
  };

  // --- Deshacer ---
  const runUndo = () => {
    if (!undo) return;
    const result = applyUndo(draft, undo);
    const text = undoOutcome(undo, result, nameOf);
    if (result.applied === 0) {
      if (result.reason !== "full") onUndo(null);
      onError(text);
      onAnnounce(text);
      return;
    }
    animated(result.draft, () => onUndo(null));
    if (undo.type === "add") toggleRef.current?.focus();
    else focusRow(undo.type === "move" ? undo.id : undo.removed[0].item.id);
    onAnnounce(text);
  };

  // --- Modal de agregar ---
  const closePicker = () => {
    setOpen(false);
    onAnnounce(
      marked > 0
        ? `Cerraste el buscador. Quedan ${marked} ${plural(marked, "marcado", "marcados")} sin agregar en ${nouns.plural}; siguen ahí cuando lo abras de nuevo.`
        : "Cerraste el buscador.",
    );
  };
  const addMarked = () => {
    const next = addItems(draft, kind, marksToEntries(marks, kind, catalog));
    if (next === draft) {
      onError(`La build admite como máximo ${MAX_BUILD_ITEMS} recomendaciones. Desmarcá alguna o quitá una de la build.`);
      return;
    }
    const record = addedRecord(draft, next, kind);
    // Primero se cierra el modal, para que la lista se anime a la vista y el foco vuelva al botón.
    flushSync(() => setOpen(false));
    animated(next, () => {
      onMarks(unmarkAll(marks, kind));
      onUndo(record);
    });
    if (record) onAnnounce(`${undoSummary(record, nouns, nameOf)} Hay un botón Deshacer para todo el lote.`);
  };

  const rows: ReactNode[] = [];
  for (const priority of BUILD_PRIORITIES) {
    const group = items.filter((item) => item.priority === priority);
    rows.push(
      <li
        key={`zone-${priority}`}
        data-box="zone"
        data-priority={priority}
        data-flip={`zone-${priority}`}
        aria-hidden="true"
        className="group flex items-center gap-2.5 pt-2.5 pb-0.5 text-[13px] leading-none text-mute after:h-px after:flex-1 after:bg-line data-over:text-brass data-over:after:bg-brass"
      >
        <span className="grid size-[26px] place-items-center border border-line-strong font-display text-sm font-bold text-ivory group-data-over:border-brass group-data-over:bg-brass group-data-over:text-void">
          {priority}
        </span>
        <span>
          Prioridad {priority} · {group.length}
        </span>
      </li>,
    );
    if (group.length === 0) {
      rows.push(
        <li
          key={`empty-${priority}`}
          data-box="empty"
          data-priority={priority}
          data-flip={`empty-${priority}`}
          aria-hidden="true"
          className="pt-2 pb-1"
        >
          <div className="grid min-h-11 place-items-center border border-dashed border-line-strong px-3 py-2.5 text-center text-sm text-mute">
            Sin ítems en {priority}
            {selecting ? "" : `. Arrastrá una fila acá para pasarla a ${priority}.`}
          </div>
        </li>,
      );
    }
    for (const item of group) {
      rows.push(
        <BuildRow
          key={item.id}
          item={item}
          place={items.indexOf(item) + 1}
          total={items.length}
          canMoveUp={canMove(draft, kind, item.id, -1)}
          canMoveDown={canMove(draft, kind, item.id, 1)}
          selection={
            selecting
              ? {
                  checked: chosen.includes(item.id),
                  onChange: (checked) =>
                    setPicked(checked ? [...chosen, item.id] : chosen.filter((other) => other !== item.id)),
                }
              : null
          }
          noteOpen={openNotes.includes(item.id)}
          onNoteOpen={(noteIsOpen) =>
            onOpenNotes(noteIsOpen ? [...openNotes, item.id] : openNotes.filter((other) => other !== item.id))
          }
          handle={{
            lifted: liftedId === item.id,
            onPointerDown: (event) => drag.begin(event, item.id),
            onKeyboardToggle: () => toggleLift(item.id),
            onKeyDown: (event) => onHandleKey(item.id, event),
          }}
          onPriority={(priority) => changePriority(item, priority)}
          onMove={(delta) => move(item, delta)}
          onNote={(note) => onChange(setItemNote(draft, kind, item.id, note))}
          onRemove={() => remove(item)}
        />,
      );
    }
  }

  return (
    <section aria-labelledby={`${id}-titulo`} data-kind={kind} className="min-w-0">
      <h2
        id={`${id}-titulo`}
        className="mb-4 font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        {title} <span className="font-mono text-sm text-mute tabular-nums">{items.length}</span>
      </h2>
      {items.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button type="button" aria-pressed={selecting} onClick={toggleMulti} className={PANEL_BUTTON}>
            {selecting ? "Listo, salir de elegir varios" : "Cambiar varios a la vez"}
          </button>
          {selecting && (
            <>
              <button type="button" onClick={pickAll} className={PANEL_BUTTON}>
                {chosen.length === items.length ? "Soltar todos" : "Elegir todos"}
              </button>
              <span className="text-sm">
                <b>{chosen.length}</b> {plural(chosen.length, "elegido", "elegidos")} · pasar a
              </span>
              <span role="group" aria-label="Pasar los elegidos a la prioridad" className="inline-flex rounded-xs border border-line-strong">
                {BUILD_PRIORITIES.map((priority) => (
                  <button
                    key={priority}
                    type="button"
                    aria-disabled={chosen.length === 0}
                    aria-label={`Pasar los elegidos a ${priority}`}
                    onClick={() => bulkPriority(priority)}
                    className={BULK_PRIORITY}
                  >
                    {priority}
                  </button>
                ))}
              </span>
              <button type="button" aria-disabled={chosen.length === 0} onClick={bulkRemove} className={`${PANEL_BUTTON} aria-disabled:cursor-default aria-disabled:text-faint`}>
                Quitar los elegidos
              </button>
            </>
          )}
        </div>
      )}
      {items.length > 0 ? (
        <div className="relative mb-4">
          <ul ref={listRef}>{rows}</ul>
          <div
            ref={slotRef}
            aria-hidden="true"
            style={{ display: "none" }}
            className="pointer-events-none absolute -inset-x-2 top-0 z-[1] border border-dashed border-brass"
          />
          <span
            ref={tipRef}
            aria-hidden="true"
            style={{ display: "none" }}
            className="pointer-events-none absolute top-0 right-2 z-20 bg-brass px-2.5 py-1.5 text-[13px] leading-none font-bold whitespace-nowrap text-void"
          />
        </div>
      ) : (
        <p className="mb-4 border border-dashed border-line-strong px-5 py-7 text-center text-mute">
          Todavía no cargaste {nouns.plural}.
          <br />
          <span className="text-sm">Tocá “Agregar” y elegí los que quieras.</span>
        </p>
      )}
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2.5">
        <button
          ref={toggleRef}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={PANEL_BUTTON}
        >
          Agregar{marked > 0 ? ` (${marked} ${plural(marked, "marcado", "marcados")})` : ""}
          <span className="sr-only"> de {nouns.plural}</span>
        </button>
        {undo && (
          <div className="flex min-w-0 flex-[1_1_300px] flex-wrap items-start gap-x-2.5 gap-y-2 border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm">
            <svg
              viewBox="0 0 18 18"
              aria-hidden="true"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-px size-5 flex-none fill-none stroke-brass stroke-[1.8]"
            >
              <path d="M3 9.5l4 4 8-9" />
            </svg>
            <span className="min-w-0 flex-[1_1_200px] wrap-anywhere">{undoSummary(undo, nouns, nameOf)}</span>
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={runUndo} className={PANEL_BUTTON}>
                Deshacer
              </button>
              <button
                type="button"
                onClick={() => {
                  onUndo(null);
                  toggleRef.current?.focus();
                }}
                className={PANEL_BUTTON}
              >
                Cerrar aviso
              </button>
            </span>
          </div>
        )}
      </div>
      <BuildPicker
        open={open}
        onClose={closePicker}
        restoreFocusRef={toggleRef}
        kind={kind}
        title={title}
        noun={nouns.plural}
        items={catalog}
        draft={draft}
        marks={marks}
        defaultPriority={defaultPriority}
        path={path}
        onMarks={onMarks}
        onDefaultPriority={onDefaultPriority}
        onAdd={addMarked}
      />
    </section>
  );
}
