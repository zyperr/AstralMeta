"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { PathId } from "../../../core/utils/game.meta";
import { useHistory, useHistoryShortcuts } from "../../../core/hooks/useHistory";
import { usePublishDraft } from "../hooks/usePublishDraft";
import type { BuildCatalog, BuildDraft, SectionNouns } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority, MainStatSlot } from "../interfaces/publish.interface";
import {
  buildError,
  clearBuild,
  countItems,
  findLongNote,
  isBuildEmpty,
  MAX_BUILD_ITEMS,
  MAX_MAIN_STATS_PER_SLOT,
  normalizeBuild,
  restoreDraft,
  setItemNote,
  toBuildsRequest,
  toggleMainStat,
} from "../utils/build-draft";
import { noteLabel, redoDoneText, statLabel, undoDoneText, undoOverflowText } from "../utils/build-labels";
import { countMarks, emptyMarks, overflow, pruneMarks, type Marks } from "../utils/build-marks";
import { playFlip, snapshotFlip } from "../utils/list-flip";
import type { MainStatSlotOptions } from "../utils/main-stat-options";
import { BuildList } from "./BuildList";
import { ClearDraftButton } from "./ClearDraftButton";
import { MainStatPicker } from "./MainStatPicker";
import { NoteDialog } from "./NoteDialog";
import { PublishBar } from "./PublishBar";

const SECTIONS: readonly { kind: BuildKind; title: string; nouns: SectionNouns }[] = [
  { kind: "light_cone", title: "Conos de luz", nouns: { plural: "conos de luz", singular: "cono de luz" } },
  {
    kind: "relic_set",
    title: "Sets de caverna",
    nouns: { plural: "sets de caverna", singular: "set de caverna" },
  },
  {
    kind: "planar",
    title: "Ornamentos planetarios",
    nouns: { plural: "ornamentos planetarios", singular: "ornamento planetario" },
  },
];

const DEFAULT_PRIORITIES: Record<BuildKind, BuildPriority> = { light_cone: "S", relic_set: "S", planar: "S" };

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
  // Lo que vive en el editor y no es parte del borrador: lo marcado sin agregar, la prioridad por defecto
  // de lo próximo que se marque, la nota que se está editando y el historial de deshacer. Vaciar o
  // descartar lo suelta todo (y, con `epoch`, vuelve a armar las listas para que no queden selecciones
  // de lo que ya no está).
  const [rawMarks, setMarks] = useState<Marks>(emptyMarks);
  const [defaults, setDefaults] = useState(DEFAULT_PRIORITIES);
  const [noteTarget, setNoteTarget] = useState<{ kind: BuildKind; id: number } | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [warned, setWarned] = useState(false);
  const history = useHistory<BuildDraft>();
  const { clear: clearHistory, startEra, dropBefore } = history;
  /** El botón de la fila que abrió la nota: recupera el foco al cerrar. */
  const noteButton = useRef<HTMLElement | null>(null);
  /** Cada apertura de la nota es un paso nuevo del historial; escribir seguido en ella, uno solo. */
  const noteSession = useRef(0);
  /** La era del historial que se abrió al empezar a publicar. */
  const publishEra = useRef(0);
  const sections = useRef<HTMLDivElement>(null);
  const resetTransient = useCallback(() => {
    setMarks(emptyMarks());
    setNoteTarget(null);
    setWarned(false);
    clearHistory();
    setEpoch((current) => current + 1);
  }, [clearHistory]);
  // Mientras se publica se puede seguir editando. Lo anterior al envío deja de describir lo publicado, así
  // que al confirmarse se descarta; lo editado después se conserva y se deshace hasta el estado enviado.
  const markSending = useCallback(() => {
    publishEra.current = startEra();
  }, [startEra]);
  const settlePublished = useCallback(() => dropBefore(publishEra.current), [dropBefore]);

  const { draft, update, dirty, showError, clearNotice, bar, clear } = usePublishDraft<BuildDraft>({
    initial,
    version,
    isEmpty: isBuildEmpty,
    empty: clearBuild,
    toRequest: (sent, sentVersion) => toBuildsRequest(characterId, sent, sentVersion),
    normalize: normalizeBuild,
    validate: buildError,
    clearConfirm: { title: "¿Borrar la build?", confirmLabel: "Borrar build" },
    onCleared: resetTransient,
    onDiscarded: resetTransient,
    onSending: markSending,
    onPublished: settlePublished,
  });
  // Un ítem que ya entró a la build (p. ej. al descartar) deja de estar marcado.
  const marks = useMemo(() => pruneMarks(rawMarks, draft), [rawMarks, draft]);
  const pending = countMarks(marks);
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const announce = (text: string) => setAnnouncement((current) => ({ text, count: current.count + 1 }));

  /** Aplica un cambio del borrador y, con `entry`, lo anota en el historial (el estado de antes y qué se hizo). */
  const change = (next: BuildDraft, entry?: { label: string; key?: string }) => {
    if (next === draft) return;
    if (entry) history.push(draft, entry.label, { key: entry.key });
    update(next);
  };

  const record = (before: BuildDraft, label: string) => history.push(before, label);

  const openNote = (kind: BuildKind, id: number, button: HTMLElement) => {
    noteButton.current = button;
    noteSession.current += 1;
    setNoteTarget({ kind, id });
  };

  const noteItem = noteTarget ? (draft.items[noteTarget.kind].find((item) => item.id === noteTarget.id) ?? null) : null;

  /**
   * Aplica el estado que devolvió el historial (al deshacer o rehacer). Son los ítems y las estadísticas
   * (el parche no entra). Las filas se animan y el foco se queda donde estaba; si ese elemento desapareció,
   * pasa al botón de la barra.
   */
  const applyHistory = (state: BuildDraft, announcement: string) => {
    const root = sections.current;
    const first = root ? snapshotFlip(root) : null;
    const focused = document.activeElement;
    const restored = restoreDraft(draft, state);
    flushSync(() => update((current) => restoreDraft(current, state)));
    if (!(focused instanceof HTMLElement) || focused === document.body || !focused.isConnected) {
      document.querySelector<HTMLElement>("[data-undo-button]")?.focus();
    }
    if (root && first) playFlip(root, first);
    announce(announcement);
    // Lo marcado no se toca: volver a un borrador con más ítems puede dejar la build y las marcas por encima del tope.
    const excess = overflow(restored, pruneMarks(rawMarks, restored));
    if (excess > 0) showError(undoOverflowText(excess));
  };
  const undo = () => {
    const entry = history.undo(draft);
    if (entry) applyHistory(entry.state, undoDoneText(entry.label));
  };
  const redo = () => {
    const entry = history.redo(draft);
    if (entry) applyHistory(entry.state, redoDoneText(entry.label));
  };
  // Ctrl+Z / Cmd+Z deshacen; Ctrl+Shift+Z / Cmd+Shift+Z / Ctrl+Y rehacen. Nunca dentro de un campo de texto ni con
  // un diálogo abierto; tampoco con una fila levantada con el teclado (su movimiento todavía no es un paso).
  useHistoryShortcuts({
    onUndo: () => {
      if (!document.querySelector('[data-handle][aria-pressed="true"]')) undo();
    },
    onRedo: () => {
      if (!document.querySelector('[data-handle][aria-pressed="true"]')) redo();
    },
  });

  const changeMarks = (next: Marks) => {
    setMarks(next);
    // El aviso de la barra hablaba de las marcas que había: si ya no quedan, deja de valer.
    if (warned && countMarks(next) === 0) {
      setWarned(false);
      clearNotice();
    }
  };

  /** Publicar no avanza con ítems marcados sin agregar: se perderían sin que nadie lo note. */
  const publish = () => {
    if (pending > 0) {
      setWarned(true);
      showError(
        `Tenés ${pending} ${pending === 1 ? "ítem marcado" : "ítems marcados"} sin agregar. Agregalos a la build o desmarcalos antes de publicar.`,
      );
      return;
    }
    // Si se rechaza por una nota larga, se abre esa nota para acortarla.
    const long = dirty ? findLongNote(normalizeBuild(draft)) : null;
    bar.onPublish();
    if (!long) return;
    const button = document.querySelector<HTMLElement>(
      `section[data-kind="${long.kind}"] [data-build-item="${long.id}"] [data-note-button]`,
    );
    if (button) openNote(long.kind, long.id, button);
  };

  const toggleStat = (slot: MainStatSlot, type: string, name: string) => {
    const next = toggleMainStat(draft, slot, type);
    if (next === draft) {
      announce(`Ya hay ${MAX_MAIN_STATS_PER_SLOT} elegidas. Quitá una para agregar ${name}.`);
      return;
    }
    const place = next.mainStats[slot].indexOf(type) + 1;
    change(next, { label: statLabel(name, place > 0) });
    announce(place > 0 ? `${name}, preferencia ${place}` : `${name} quitada`);
  };

  return (
    <>
      {/* Siempre montada; el span nuevo hace que un texto repetido se vuelva a anunciar. */}
      <p aria-live="polite" className="sr-only">
        <span key={announcement.count}>{announcement.text}</span>
      </p>
      <div ref={sections} className="grid grid-cols-1 gap-12">
        {SECTIONS.map(({ kind, title, nouns }) => (
          <BuildList
            key={`${kind}-${epoch}`}
            kind={kind}
            title={title}
            nouns={nouns}
            draft={draft}
            catalog={catalog[kind]}
            path={kind === "light_cone" && path ? path : undefined}
            marks={marks}
            defaultPriority={defaults[kind]}
            onChange={change}
            onRecord={record}
            onEditNote={openNote}
            onMarks={changeMarks}
            onDefaultPriority={(priority) => setDefaults((current) => ({ ...current, [kind]: priority }))}
            onError={showError}
            onAnnounce={announce}
          />
        ))}
        <MainStatPicker slots={mainStatOptions} selected={draft.mainStats} onToggle={toggleStat} />
      </div>
      <ClearDraftButton label="Vaciar build" {...clear} />
      <NoteDialog
        item={noteItem}
        onChange={(note) => {
          if (!noteTarget || !noteItem) return;
          change(setItemNote(draft, noteTarget.kind, noteTarget.id, note), {
            label: noteLabel(noteItem.name),
            key: `nota:${noteTarget.kind}:${noteTarget.id}:${noteSession.current}`,
          });
        }}
        onClose={() => setNoteTarget(null)}
        restoreFocusRef={noteButton}
      />
      <PublishBar
        {...bar}
        onPublish={publish}
        detail={`${countItems(draft)} de ${MAX_BUILD_ITEMS} recomendaciones`}
        undo={{ label: history.nextLabel, onUndo: undo }}
        redo={{ label: history.redoLabel, onRedo: redo }}
      />
    </>
  );
}
