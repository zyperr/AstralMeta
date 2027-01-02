"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { PathId } from "../../../core/utils/game.meta";
import { useRowDrag } from "../hooks/useRowDrag";
import type { BuildDraft, BuildItem, CatalogItem, SectionNouns } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority } from "../interfaces/publish.interface";
import {
  addItems,
  canMove,
  MAX_BUILD_ITEMS,
  moveItem,
  moveItemTo,
  placementOf,
  removeItems,
  setItemPriority,
  setItemsPriority,
  type Placement,
} from "../utils/build-draft";
import { addLabel, moveLabel, priorityLabel, removeLabel } from "../utils/build-labels";
import { stepPlacement } from "../utils/build-drag";
import { marksToEntries, unmarkAll, type Marks } from "../utils/build-marks";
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
  /**
   * Aplica un borrador nuevo. Con `entry` se anota en el historial de deshacer (el editor guarda el de antes);
   * sin ella no (los pasos de una fila levantada con el teclado: se anotan juntos al soltarla).
   */
  onChange: (next: BuildDraft, entry?: { label: string; key?: string }) => void;
  /** Anota en el historial un cambio que ya se aplicó, a partir del borrador de antes. */
  onRecord: (before: BuildDraft, label: string) => void;
  /** Abre el mini modal de la nota de un ítem. */
  onEditNote: (kind: BuildKind, id: number, button: HTMLButtonElement) => void;
  onMarks: (next: Marks) => void;
  onDefaultPriority: (priority: BuildPriority) => void;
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
  onChange,
  onRecord,
  onEditNote,
  onMarks,
  onDefaultPriority,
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

  const nameOf = (itemId: number) => items.find((item) => item.id === itemId)?.name ?? "";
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
   * se le devuelve. `entry` es la descripción para el historial de deshacer; `inside` corre en la misma
   * actualización, para que el cambio y lo que depende de él (la selección) se dibujen juntos.
   */
  const animated = (next: BuildDraft, entry?: { label: string }, inside?: () => void) => {
    const list = listRef.current;
    const focused = document.activeElement;
    const first = list ? snapshotFlip(list) : null;
    flushSync(() => {
      onChange(next, entry);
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
    animated(next, { label: priorityLabel([item], priority) });
    onAnnounce(`${item.name} pasó a prioridad ${priority}, ${placeText(next, item.id)}`);
  };

  const move = (item: BuildItem, delta: -1 | 1) => {
    const next = moveItem(draft, kind, item.id, delta);
    if (next === draft) return;
    animated(next, { label: moveLabel(item.name) });
    onAnnounce(`${item.name}, ${placeText(next, item.id)}`);
  };

  const remove = (item: BuildItem) => {
    const neighbor = nextFocusId(
      items.map((current) => current.id),
      item.id,
    );
    animated(removeItems(draft, kind, [item.id]), { label: removeLabel([item], nouns) });
    focusRow(neighbor ?? undefined);
    onAnnounce(`${item.name} quitado. Podés deshacerlo desde la barra de abajo.`);
  };

  // --- Arrastrar con el puntero ---
  const dropRow = (itemId: number, from: Placement, to: Placement) => {
    const next = moveItemTo(draft, kind, itemId, to);
    onChange(next, { label: moveLabel(nameOf(itemId)) });
    onAnnounce(`${describe(next, itemId)}.`);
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
    const from = placementOf(lifted.before, kind, lifted.id);
    const to = placementOf(draft, kind, lifted.id);
    const moved = !from || !to || from.priority !== to.priority || from.index !== to.index;
    setLifted(null);
    // Levantar, mover varias veces y soltar es un solo paso para deshacer; cancelar no deja ninguno.
    if (moved) onRecord(lifted.before, moveLabel(nameOf(lifted.id)));
    onAnnounce(`Soltaste ${describe(draft, lifted.id)}.`);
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
    animated(next, { label: priorityLabel(items.filter((item) => ids.includes(item.id)), priority) });
    onAnnounce(`${chosen.length} ${plural(chosen.length, "pasó", "pasaron")} a prioridad ${priority}.`);
  };
  const bulkRemove = () => {
    if (chosen.length === 0) {
      onAnnounce("Elegí al menos uno para quitar.");
      return;
    }
    animated(removeItems(draft, kind, chosen), { label: removeLabel(items.filter((item) => chosen.includes(item.id)), nouns) }, () =>
      setPicked([]),
    );
    toggleRef.current?.focus();
    onAnnounce(
      `Quitaste ${chosen.length} ${chosen.length === 1 ? nouns.singular : nouns.plural}. Podés deshacerlo desde la barra de abajo.`,
    );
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
    const added = next.items[kind].length - items.length;
    // Primero se cierra el modal, para que la lista se anime a la vista y el foco vuelva al botón.
    flushSync(() => setOpen(false));
    animated(next, { label: addLabel(added, nouns) }, () => onMarks(unmarkAll(marks, kind)));
    onAnnounce(`Agregaste ${added} ${added === 1 ? nouns.singular : nouns.plural}. Podés deshacerlo desde la barra de abajo.`);
  };

  const rows: ReactNode[] = [];
  for (const priority of BUILD_PRIORITIES) {
    const group = items.filter((item) => item.priority === priority);
    rows.push(
      <li
        key={`zone-${priority}`}
        data-box="zone"
        data-priority={priority}
        data-flip={`zone-${kind}-${priority}`}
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
          data-flip={`empty-${kind}-${priority}`}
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
          kind={kind}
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
          onEditNote={(button) => onEditNote(kind, item.id, button)}
          handle={{
            lifted: liftedId === item.id,
            onPointerDown: (event) => drag.begin(event, item.id),
            onKeyboardToggle: () => toggleLift(item.id),
            onKeyDown: (event) => onHandleKey(item.id, event),
          }}
          onPriority={(priority) => changePriority(item, priority)}
          onMove={(delta) => move(item, delta)}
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
