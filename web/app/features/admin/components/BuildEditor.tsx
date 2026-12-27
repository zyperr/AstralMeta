"use client";

import { useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { PathId } from "../../../core/utils/game.meta";
import { usePublishDraft } from "../hooks/usePublishDraft";
import type { BuildCatalog, BuildDraft, BuildItem, CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority, MainStatSlot } from "../interfaces/publish.interface";
import {
  addItem,
  buildError,
  canMove,
  clearBuild,
  isBuildEmpty,
  isFull,
  MAX_BUILD_ITEMS,
  MAX_MAIN_STATS_PER_SLOT,
  moveItem,
  normalizeBuild,
  removeItem,
  setItemNote,
  setItemPriority,
  toBuildsRequest,
  toggleMainStat,
} from "../utils/build-draft";
import type { MainStatSlotOptions } from "../utils/main-stat-options";
import { nextFocusId } from "../utils/tier-draft";
import { BuildPicker } from "./BuildPicker";
import { BuildRow } from "./BuildRow";
import { ClearDraftButton } from "./ClearDraftButton";
import { MainStatPicker } from "./MainStatPicker";
import { PANEL_BUTTON } from "./panel-ui";
import { PublishBar } from "./PublishBar";

type Announce = (text: string) => void;

interface SectionCopy {
  title: string;
  /** En plural y minúsculas, para el buscador. */
  noun: string;
}

const SECTIONS: readonly (SectionCopy & { kind: BuildKind })[] = [
  { kind: "light_cone", title: "Conos de luz", noun: "conos de luz" },
  { kind: "relic_set", title: "Sets de caverna", noun: "sets de caverna" },
  { kind: "planar", title: "Ornamentos planetarios", noun: "ornamentos planetarios" },
];

function placeOf(draft: BuildDraft, kind: BuildKind, id: number): string {
  const list = draft.items[kind];
  return `puesto ${list.findIndex((item) => item.id === id) + 1} de ${list.length}`;
}

interface BuildListProps extends SectionCopy {
  kind: BuildKind;
  draft: BuildDraft;
  catalog: readonly CatalogItem[];
  path?: { id: PathId; label: string };
  onChange: (next: BuildDraft) => void;
  onError: (text: string) => void;
  onAnnounce: Announce;
}

function BuildList({
  kind,
  title,
  noun,
  draft,
  catalog,
  path,
  onChange,
  onError,
  onAnnounce,
}: BuildListProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const items = draft.items[kind];
  const added = useMemo(() => new Set(items.map((item) => item.id)), [items]);

  /** Reordenar mueve la fila en el documento y puede quitarle el foco: se le devuelve. */
  const changeKeepingFocus = (next: BuildDraft) => {
    const focused = document.activeElement;
    flushSync(() => onChange(next));
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  };

  const add = (item: CatalogItem, priority: BuildPriority): boolean => {
    if (isFull(draft)) {
      onError(`La build admite como máximo ${MAX_BUILD_ITEMS} recomendaciones. Quita una para agregar otra.`);
      return false;
    }
    onChange(addItem(draft, kind, item, priority));
    onAnnounce(`${item.name} agregado con prioridad ${priority}`);
    return true;
  };

  const changePriority = (item: BuildItem, priority: BuildPriority) => {
    const next = setItemPriority(draft, kind, item.id, priority);
    if (next === draft) return;
    changeKeepingFocus(next);
    onAnnounce(`${item.name} pasó a prioridad ${priority}, ${placeOf(next, kind, item.id)}`);
  };

  const move = (item: BuildItem, delta: -1 | 1) => {
    const next = moveItem(draft, kind, item.id, delta);
    if (next === draft) return;
    changeKeepingFocus(next);
    onAnnounce(`${item.name}, ${placeOf(next, kind, item.id)}`);
  };

  const remove = (item: BuildItem) => {
    const neighbor = nextFocusId(
      items.map((current) => current.id),
      item.id,
    );
    flushSync(() => onChange(removeItem(draft, kind, item.id)));
    const row =
      neighbor === null
        ? null
        : listRef.current?.querySelector<HTMLButtonElement>(`[data-build-item="${neighbor}"] button`);
    (row ?? toggleRef.current)?.focus();
    onAnnounce(`${item.name} quitado`);
  };

  const toggle = () => {
    flushSync(() => setOpen(!open));
    if (!open) searchRef.current?.focus();
  };

  return (
    <section aria-labelledby={`${id}-titulo`} className="min-w-0">
      <h2
        id={`${id}-titulo`}
        className="mb-4 font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        {title} <span className="font-mono text-sm text-mute tabular-nums">{items.length}</span>
      </h2>
      {items.length > 0 ? (
        <ul ref={listRef} className="mb-4">
          {items.map((item) => (
            <BuildRow
              key={item.id}
              item={item}
              canMoveUp={canMove(draft, kind, item.id, -1)}
              canMoveDown={canMove(draft, kind, item.id, 1)}
              onPriority={(priority) => changePriority(item, priority)}
              onMove={(delta) => move(item, delta)}
              onNote={(note) => onChange(setItemNote(draft, kind, item.id, note))}
              onRemove={() => remove(item)}
            />
          ))}
        </ul>
      ) : (
        <p className="mb-4 border border-dashed border-line-strong px-5 py-7 text-center text-mute">
          Sin {noun}.
        </p>
      )}
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? `${id}-catalogo` : undefined}
        onClick={toggle}
        className={PANEL_BUTTON}
      >
        {open ? "Cerrar buscador" : "Agregar"}
        <span className="sr-only">{open ? ` de ${noun}` : ` ${noun}`}</span>
      </button>
      {open && (
        <BuildPicker
          id={`${id}-catalogo`}
          noun={noun}
          items={catalog}
          added={added}
          path={path}
          searchRef={searchRef}
          onAdd={add}
          onAnnounce={onAnnounce}
        />
      )}
    </section>
  );
}

interface BuildEditorProps {
  characterId: number;
  /** Vía del personaje, para filtrar los conos. Null si la app no la conoce: se ven todos. */
  path: { id: PathId; label: string } | null;
  catalog: BuildCatalog;
  mainStatOptions: readonly MainStatSlotOptions[];
  /** Solo se leen al montar: la página identifica el editor por personaje y sección. */
  initial: BuildDraft;
  version: string;
}

export function BuildEditor({
  characterId,
  path,
  catalog,
  mainStatOptions,
  initial,
  version,
}: BuildEditorProps) {
  const { draft, update, showError, bar, clear } = usePublishDraft<BuildDraft>({
    initial,
    version,
    isEmpty: isBuildEmpty,
    empty: clearBuild,
    toRequest: (sent, sentVersion) => toBuildsRequest(characterId, sent, sentVersion),
    normalize: normalizeBuild,
    validate: buildError,
    clearConfirm: { title: "¿Borrar la build?", confirmLabel: "Borrar build" },
  });
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const announce: Announce = (text) =>
    setAnnouncement((current) => ({ text, count: current.count + 1 }));

  const toggleStat = (slot: MainStatSlot, type: string, name: string) => {
    const next = toggleMainStat(draft, slot, type);
    if (next === draft) {
      announce(`Ya hay ${MAX_MAIN_STATS_PER_SLOT} elegidas. Quita una para agregar ${name}.`);
      return;
    }
    update(next);
    const place = next.mainStats[slot].indexOf(type) + 1;
    announce(place > 0 ? `${name}, preferencia ${place}` : `${name} quitada`);
  };

  return (
    <>
      {/* Siempre montada; el span nuevo hace que un texto repetido se vuelva a anunciar. */}
      <p aria-live="polite" className="sr-only">
        <span key={announcement.count}>{announcement.text}</span>
      </p>
      <div className="grid grid-cols-1 gap-12">
        {SECTIONS.map(({ kind, title, noun }) => (
          <BuildList
            key={kind}
            kind={kind}
            title={title}
            noun={noun}
            draft={draft}
            catalog={catalog[kind]}
            path={kind === "light_cone" && path ? path : undefined}
            onChange={update}
            onError={showError}
            onAnnounce={announce}
          />
        ))}
        <MainStatPicker slots={mainStatOptions} selected={draft.mainStats} onToggle={toggleStat} />
      </div>
      <ClearDraftButton label="Vaciar build" {...clear} />
      <PublishBar {...bar} />
    </>
  );
}
