"use client";

import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MODE_META, type TierModeId } from "../../../core/utils/tier-modes";
import type { TierRank } from "../../../core/utils/tier-style";
import { usePublishDraft } from "../hooks/usePublishDraft";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierDraft } from "../interfaces/tier-editor.interface";
import { countCharacters } from "../utils/content-status.labels";
import {
  addTo,
  clearTiers,
  findPlace,
  isEmptyTierDraft,
  moveToTier,
  nextFocusId,
  removeFrom,
  searchCharacters,
  shift,
  toTiersRequest,
  unassigned,
} from "../utils/tier-draft";
import { ClearDraftButton } from "./ClearDraftButton";
import { PublishBar } from "./PublishBar";
import { TierMoveBar } from "./TierMoveBar";
import { TierPool } from "./TierPool";
import { TierRows } from "./TierRows";
import { TierSegmented } from "./TierSegmented";

/** En pantallas angostas se ve una de las dos. */
type View = "tiers" | "pool";

/** Enfoca el primero que esté en pantalla: en pantallas angostas una de las vistas está oculta. */
function focusFirstVisible(...elements: (HTMLElement | null | undefined)[]) {
  elements.find((element) => element && element.getClientRects().length > 0)?.focus();
}

interface TierEditorProps {
  mode: TierModeId;
  characters: readonly PanelCharacter[];
  initial: TierDraft;
  version: string;
}

export function TierEditor({ mode, characters, initial, version }: TierEditorProps) {
  const { label } = MODE_META[mode];
  const [selected, setSelected] = useState<number | null>(null);
  const { draft, update, bar, clear } = usePublishDraft<TierDraft>({
    initial,
    version,
    isEmpty: isEmptyTierDraft,
    empty: clearTiers,
    toRequest: (value, current) => toTiersRequest(mode, value, current),
    clearConfirm: { title: `¿Vaciar ${label}?`, confirmLabel: "Vaciar tier list" },
    onCleared: () => setSelected(null),
  });

  const [destination, setDestination] = useState<TierRank>("S");
  const [view, setView] = useState<View>("tiers");
  const [query, setQuery] = useState("");
  const [announcement, setAnnouncement] = useState({ text: "", key: 0 });

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(characters.map((item) => [item.id, item])), [characters]);
  const pool = unassigned(characters, draft);
  const visible = searchCharacters(pool, query);
  // Tras publicar o descartar, el elegido puede no estar ubicado: entonces no hay barra.
  const place = selected === null ? null : findPlace(draft, selected);
  const character = place && selected !== null ? byId.get(selected) : undefined;

  const announce = (text: string) => setAnnouncement((current) => ({ text, key: current.key + 1 }));
  const nameOf = (id: number) => byId.get(id)?.name ?? "";
  const portrait = (attribute: "data-pool" | "data-placed", id: number) =>
    rootRef.current?.querySelector<HTMLButtonElement>(`[${attribute}="${id}"]`);
  const tiersViewButton = () => viewRef.current?.querySelector<HTMLButtonElement>("button");

  const add = (id: number) => {
    const next = nextFocusId(visible.map((item) => item.id), id);
    const target = next === null ? searchRef.current : portrait("data-pool", next);
    target?.focus({ preventScroll: true });
    update(addTo(draft, id, destination));
    setSelected(null);
    announce(`${nameOf(id)} agregado a ${destination}`);
  };

  const select = (id: number, keyboard: boolean) => {
    if (selected === id) {
      setSelected(null);
      return;
    }
    if (keyboard) {
      // La barra está al final del documento: sin mover el foco habría que recorrer todos los retratos.
      flushSync(() => setSelected(id));
      moveRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    } else {
      setSelected(id);
    }
    announce(`${nameOf(id)} elegido. Las opciones para moverlo están al final de la página.`);
  };

  const close = () => {
    if (selected === null) return;
    focusFirstVisible(portrait("data-placed", selected), tiersViewButton());
    setSelected(null);
  };

  const move = (tier: TierRank) => {
    if (selected === null || place?.tier === tier) return;
    update(moveToTier(draft, selected, tier));
    announce(`${nameOf(selected)} pasó a ${tier}`);
  };

  const reorder = (delta: -1 | 1) => {
    if (selected === null || !place) return;
    const next = shift(draft, selected, delta);
    if (next === draft) return;
    update(next);
    announce(`Puesto ${place.index + delta + 1} de ${place.count}`);
  };

  const remove = () => {
    if (selected === null || !place) return;
    const neighbor = nextFocusId(draft.tiers[place.tier], selected);
    if (neighbor === null) focusFirstVisible(searchRef.current, tiersViewButton());
    else focusFirstVisible(portrait("data-placed", neighbor), tiersViewButton());
    update(removeFrom(draft, selected));
    setSelected(null);
    announce(`${nameOf(selected)} quitado`);
  };

  const changeView = (next: View) => {
    setView(next);
    setSelected(null);
  };

  const changeQuery = (next: string) => {
    setQuery(next);
    announce(countCharacters(searchCharacters(pool, next).length));
  };

  return (
    <div ref={rootRef}>
      {/* Siempre montada; el span nuevo hace que un texto repetido se vuelva a anunciar. */}
      <p aria-live="polite" className="sr-only">
        <span key={announcement.key}>{announcement.text}</span>
      </p>

      <TierSegmented
        ref={viewRef}
        label="Vista"
        value={view}
        options={[
          { value: "tiers", text: `Tiers (${characters.length - pool.length})` },
          { value: "pool", text: `Sin asignar (${pool.length})` },
        ]}
        onChange={changeView}
        className="mb-4 flex w-full *:flex-1 min-[1021px]:hidden"
      />

      <div className="grid grid-cols-1 items-start gap-7 min-[1021px]:grid-cols-[minmax(0,1fr)_392px]">
        <div className={view === "tiers" ? "min-w-0" : "min-w-0 max-[1021px]:hidden"}>
          <TierRows
            label={label}
            draft={draft}
            characters={byId}
            destination={destination}
            selected={selected}
            onSelect={select}
          />
        </div>
        <TierPool
          visible={visible}
          total={pool.length}
          destination={destination}
          query={query}
          searchRef={searchRef}
          onDestinationChange={setDestination}
          onQueryChange={changeQuery}
          onAdd={add}
          className={view === "pool" ? "" : "max-[1021px]:hidden"}
        />
      </div>

      <ClearDraftButton label="Vaciar tier list" {...clear} />

      <PublishBar {...bar}>
        {place && character && (
          <TierMoveBar
            character={character}
            place={place}
            tiersRef={moveRef}
            onMove={move}
            onShift={reorder}
            onRemove={remove}
            onClose={close}
          />
        )}
      </PublishBar>
    </div>
  );
}
