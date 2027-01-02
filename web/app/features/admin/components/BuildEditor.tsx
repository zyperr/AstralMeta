"use client";

import { useCallback, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { PathId } from "../../../core/utils/game.meta";
import { usePublishDraft } from "../hooks/usePublishDraft";
import type { BuildCatalog, BuildDraft } from "../interfaces/build-draft.interface";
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
  toBuildsRequest,
  toggleMainStat,
  type UndoRecord,
} from "../utils/build-draft";
import { countMarks, emptyMarks, pruneMarks, type Marks } from "../utils/build-marks";
import type { SectionNouns } from "../utils/build-undo-text";
import type { MainStatSlotOptions } from "../utils/main-stat-options";
import { BuildList } from "./BuildList";
import { ClearDraftButton } from "./ClearDraftButton";
import { MainStatPicker } from "./MainStatPicker";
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

const NO_OPEN_NOTES: Record<BuildKind, number[]> = { light_cone: [], relic_set: [], planar: [] };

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
  // de lo próximo que se marque y lo que se puede deshacer. Vaciar o descartar lo suelta todo (y, con
  // `epoch`, vuelve a armar las listas para que no queden selecciones de lo que ya no está).
  const [rawMarks, setMarks] = useState<Marks>(emptyMarks);
  const [defaults, setDefaults] = useState(DEFAULT_PRIORITIES);
  const [undos, setUndos] = useState<Partial<Record<BuildKind, UndoRecord | null>>>({});
  const [openNotes, setOpenNotes] = useState<Record<BuildKind, number[]>>(NO_OPEN_NOTES);
  const [epoch, setEpoch] = useState(0);
  const [warned, setWarned] = useState(false);
  const resetTransient = useCallback(() => {
    setMarks(emptyMarks());
    setUndos({});
    setOpenNotes(NO_OPEN_NOTES);
    setWarned(false);
    setEpoch((current) => current + 1);
  }, []);
  const dropUndos = useCallback(() => setUndos({}), []);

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
    onPublished: dropUndos,
  });
  // Un ítem que ya entró a la build (p. ej. al descartar) deja de estar marcado.
  const marks = useMemo(() => pruneMarks(rawMarks, draft), [rawMarks, draft]);
  const pending = countMarks(marks);
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const announce = (text: string) => setAnnouncement((current) => ({ text, count: current.count + 1 }));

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
    // Si se rechaza por una nota larga, la fila se abre con su texto a mano para acortarla.
    const long = dirty ? findLongNote(normalizeBuild(draft)) : null;
    bar.onPublish();
    if (!long) return;
    flushSync(() =>
      setOpenNotes((current) =>
        current[long.kind].includes(long.id) ? current : { ...current, [long.kind]: [...current[long.kind], long.id] },
      ),
    );
    document
      .querySelector<HTMLTextAreaElement>(`section[data-kind="${long.kind}"] [data-build-item="${long.id}"] textarea`)
      ?.focus();
  };

  const toggleStat = (slot: MainStatSlot, type: string, name: string) => {
    const next = toggleMainStat(draft, slot, type);
    if (next === draft) {
      announce(`Ya hay ${MAX_MAIN_STATS_PER_SLOT} elegidas. Quitá una para agregar ${name}.`);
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
            undo={undos[kind] ?? null}
            openNotes={openNotes[kind]}
            onOpenNotes={(ids) => setOpenNotes((current) => ({ ...current, [kind]: ids }))}
            onChange={update}
            onMarks={changeMarks}
            onDefaultPriority={(priority) => setDefaults((current) => ({ ...current, [kind]: priority }))}
            onUndo={(record) => setUndos((current) => ({ ...current, [kind]: record }))}
            onError={showError}
            onAnnounce={announce}
          />
        ))}
        <MainStatPicker slots={mainStatOptions} selected={draft.mainStats} onToggle={toggleStat} />
      </div>
      <ClearDraftButton label="Vaciar build" {...clear} />
      <PublishBar
        {...bar}
        onPublish={publish}
        detail={`${countItems(draft)} de ${MAX_BUILD_ITEMS} recomendaciones`}
      />
    </>
  );
}
