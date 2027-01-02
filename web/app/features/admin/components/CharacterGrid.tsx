"use client";

import { useMemo, useState } from "react";
import { Chip } from "../../../core/components/filters/Chip";
import { useSyncFiltersToUrl } from "../../../core/hooks/useUrlFilters";
import { buildSearchIndex } from "../../../core/utils/catalog-filters";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  ContentFilters,
  PanelCharacter,
  PendingFilter,
} from "../interfaces/content-status.interface";
import { ADMIN_ROUTES } from "../utils/admin-routes";
import { filterCharacters, filtersToSearch } from "../utils/content-status.filters";
import {
  characterAccessibleName,
  characterDetail,
  countCharacters,
  emptyMessage,
} from "../utils/content-status.labels";
import { CharacterFace } from "./CharacterFace";
import { GuardedLink } from "../../../core/components/UnsavedChanges";

const FILTER_OPTIONS: readonly { value: PendingFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "sin-build", label: "Sin build" },
  { value: "sin-resumen", label: "Sin resumen" },
];

function Mark({ letter, done }: { letter: string; done: boolean }) {
  return (
    <span
      className={`border px-1.5 py-px text-[12px] ${
        done ? "border-brass bg-brass font-semibold text-void" : "border-dashed border-faint text-faint"
      }`}
    >
      {letter}
    </span>
  );
}

function CharacterLink({ character, section }: { character: PanelCharacter; section: "build" | "resumen" }) {
  return (
    <GuardedLink
      href={ADMIN_ROUTES.character(character.id, section)}
      prefetch={false}
      aria-label={characterAccessibleName(character)}
      title={characterDetail(character)}
      className={`group flex w-[84px] flex-col items-center gap-[5px] text-center text-xs leading-[1.2] text-mute hover:text-ivory ${FOCUS_RING}`}
    >
      <CharacterFace character={character} muted={!character.hasBuild && !character.hasSummary} />
      <span aria-hidden="true" className="line-clamp-2 w-full wrap-anywhere">
        {character.name}
      </span>
      <span aria-hidden="true" className="flex gap-1">
        <Mark letter="B" done={character.hasBuild} />
        <Mark letter="R" done={character.hasSummary} />
      </span>
    </GuardedLink>
  );
}

interface CharacterGridProps {
  characters: readonly PanelCharacter[];
  initialFilters: ContentFilters;
}

/** Filtros, buscador y grilla de personajes; todo se filtra en el navegador. */
export function CharacterGrid({ characters, initialFilters }: CharacterGridProps) {
  const [filters, setFilters] = useState(initialFilters);
  useSyncFiltersToUrl(filters, filtersToSearch);

  const index = useMemo(
    () => buildSearchIndex(characters, (character) => character.name),
    [characters],
  );
  const visible = filterCharacters(characters, filters, index);
  // Los conteos son sobre el total: la búsqueda no cambia lo que falta cargar.
  const counts: Record<PendingFilter, number> = {
    todos: characters.length,
    "sin-build": characters.filter((character) => !character.hasBuild).length,
    "sin-resumen": characters.filter((character) => !character.hasSummary).length,
  };
  const section = filters.pending === "sin-resumen" ? "resumen" : "build";

  return (
    <>
      <div className="mt-4 mb-[22px] grid grid-cols-1 items-center gap-x-5 gap-y-3 min-[701px]:grid-cols-[minmax(0,1fr)_300px]">
        <div role="group" aria-label="Filtrar personajes" className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map(({ value, label }) => (
            <Chip
              key={value}
              pressed={filters.pending === value}
              onClick={() => setFilters((current) => ({ ...current, pending: value }))}
              count={counts[value]}
              className="h-11! px-[13px]! text-[14.5px]!"
            >
              {label}
            </Chip>
          ))}
        </div>
        <input
          type="search"
          value={filters.query}
          onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
          aria-label="Buscar personaje"
          placeholder="Buscar personaje…"
          autoComplete="off"
          className={`h-11 w-full min-w-0 rounded-xs border border-line-strong bg-hull px-3 text-ivory placeholder:text-faint hover:border-brass ${FOCUS_RING}`}
        />
      </div>

      <p aria-live="polite" className="sr-only">
        {countCharacters(visible.length)}
      </p>

      {visible.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] justify-items-center gap-x-2 gap-y-5">
          {visible.map((character) => (
            <li key={character.id} className="min-w-0">
              <CharacterLink character={character} section={section} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="border border-dashed border-line-strong px-5 py-7 text-center wrap-anywhere text-mute">
          {emptyMessage(characters.length, filters.query)}
        </p>
      )}
    </>
  );
}
