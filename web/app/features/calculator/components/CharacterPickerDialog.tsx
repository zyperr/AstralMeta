"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { ElementChips } from "../../../core/components/filters/ElementChips";
import { RarityChips } from "../../../core/components/filters/RarityChips";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { useModalBehavior } from "../../../core/hooks/useModalBehavior";
import { facetCounts, normalize } from "../../../core/utils/facets";
import {
  ELEMENT_ORDER,
  ELEMENTS,
  PATH_ORDER,
  PATHS,
  RARITY_STYLE,
  type ElementId,
  type PathId,
  type Rarity,
} from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CalculatorCharacter } from "../interfaces/calculator.interface";
import { MAX_TEAM_SIZE } from "../utils/calculator.utils";

type Facet = "element" | "path" | "rarity";

interface PickerFilters {
  query: string;
  element: ElementId | null;
  path: PathId | null;
  rarity: Rarity | null;
}

/** Dentro del modal las filas hacen wrap desde sm (ChipRow las deja deslizables hasta `menu`). */
const WRAP_CHIPS = "sm:flex-wrap! sm:overflow-visible!";

const EMPTY_FILTERS: PickerFilters = { query: "", element: null, path: null, rarity: null };

/** Aplica la búsqueda y todas las facetas salvo `skip`, para contar cuántos quedan en cada opción. */
function matchesFilters(c: CalculatorCharacter, f: PickerFilters, skip?: Facet): boolean {
  if (skip !== "element" && f.element && c.element !== f.element) return false;
  if (skip !== "path" && f.path && c.path !== f.path) return false;
  if (skip !== "rarity" && f.rarity && c.rarity !== f.rarity) return false;
  const q = normalize(f.query.trim());
  if (!q) return true;
  return (
    normalize(c.name).includes(q) ||
    normalize(ELEMENTS[c.element].label).includes(q) ||
    normalize(PATHS[c.path].label).includes(q)
  );
}

interface CharacterPickerDialogProps {
  open: boolean;
  characters: CalculatorCharacter[];
  selectedIds: readonly number[];
  loadingId: number | null;
  onSelect: (character: CalculatorCharacter) => void;
  onRemove: (characterId: number) => void;
  onClose: () => void;
}

export function CharacterPickerDialog({
  open,
  characters,
  selectedIds,
  loadingId,
  onSelect,
  onRemove,
  onClose,
}: CharacterPickerDialogProps) {
  const [filters, setFilters] = useState<PickerFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useModalBehavior({
    open,
    onClose,
    initialFocusRef: inputRef,
    containerRef,
    trapFocus: true,
    focusableSelector: "input, button:not([disabled])",
  });

  const filtered = useMemo(
    () => characters.filter((character) => matchesFilters(character, filters)),
    [characters, filters],
  );

  const availablePaths = useMemo(
    () => PATH_ORDER.filter((id) => characters.some((c) => c.path === id)),
    [characters],
  );
  const availableElements = useMemo(
    () => ELEMENT_ORDER.filter((id) => characters.some((c) => c.element === id)),
    [characters],
  );

  const counts = useMemo(
    () => ({
      element: facetCounts(characters, filters, matchesFilters, "element", (c) => c.element),
      path: facetCounts(characters, filters, matchesFilters, "path", (c) => c.path),
      rarity: facetCounts<CalculatorCharacter, PickerFilters, Facet, Rarity>(
        characters,
        filters,
        matchesFilters,
        "rarity",
        (c) => c.rarity,
      ),
    }),
    [characters, filters],
  );

  const selectedCharacters = useMemo(
    () =>
      selectedIds
        .map((id) => characters.find((character) => character.id === id))
        .filter((character): character is CalculatorCharacter => character !== undefined),
    [characters, selectedIds],
  );

  const hasFilters =
    filters.query.trim() !== "" ||
    filters.element !== null ||
    filters.path !== null ||
    filters.rarity !== null;
  const activeFacets =
    (filters.element !== null ? 1 : 0) + (filters.path !== null ? 1 : 0) + (filters.rarity !== null ? 1 : 0);
  const teamFull = selectedIds.length >= MAX_TEAM_SIZE;

  const setFilter = <K extends keyof PickerFilters>(key: K, value: PickerFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  if (!open || typeof document === "undefined") return null;

  // Portal al body: la página envuelve todo en `isolate`, que dejaría el z-50 del modal por debajo de la navegación inferior.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-void/80 p-0 backdrop-blur-xs sm:px-4 sm:pt-16 sm:pb-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* En móvil ocupa toda la pantalla, sin borde ni esquinas cortadas; desde sm es el modal centrado. */}
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
        className="relative flex h-dvh w-full min-w-0 max-w-none flex-col p-0 sm:h-auto sm:max-h-[82dvh] sm:max-w-3xl sm:p-px"
      >
        <span aria-hidden="true" className="chamfer absolute inset-0 hidden bg-line-strong sm:block" />
        <div className="chamfer relative flex min-h-0 min-w-0 flex-1 flex-col bg-hull p-4 max-sm:[clip-path:none]! sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="picker-title"
                className="font-display text-lg font-semibold text-ivory sm:text-xl"
              >
                <span className="sm:hidden">Elegir personajes</span>
                <span className="hidden sm:inline">Añadir personajes al equipo</span>
              </h2>
              <span className="font-mono text-xs text-brass">
                {selectedIds.length}/{MAX_TEAM_SIZE} en equipo
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`h-9 shrink-0 cursor-pointer rounded-xs border border-brass/70 bg-brass/10 px-3 text-xs font-medium text-brass transition-colors hover:bg-brass/20 ${FOCUS_RING}`}
              >
                Listo
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar selector"
                className={`flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xs border border-line text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="mt-3 min-w-0 sm:mt-4">
            <ul
              aria-label="Personajes en el equipo"
              className="flex min-w-0 flex-wrap gap-2"
            >
              {selectedCharacters.length === 0 ? (
                <li className="text-sm text-mute">
                  Todavía no elegiste a nadie. Toca un personaje para añadirlo.
                </li>
              ) : (
                selectedCharacters.map((character) => (
                  <li
                    key={character.id}
                    className="flex flex-none items-center gap-2 rounded-xs border border-brass/50 bg-brass/10 py-1 pr-1 pl-1"
                  >
                    <span className="relative size-7 shrink-0 overflow-hidden rounded-xs border border-line bg-void">
                      <Image
                        src={character.icon}
                        alt=""
                        width={28}
                        height={28}
                        sizes="28px"
                        className="size-full object-cover"
                      />
                    </span>
                    <span className="max-w-28 truncate font-body text-sm text-ivory">
                      {character.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemove(character.id)}
                      aria-label={`Quitar a ${character.name} del equipo`}
                      className={`flex size-8 shrink-0 items-center justify-center rounded-xs border border-line text-xs text-mute transition-colors hover:border-rose-400/60 hover:text-rose-300 ${FOCUS_RING}`}
                    >
                      ✕
                    </button>
                  </li>
                ))
              )}
            </ul>
            {teamFull && (
              <p role="status" className="mt-2 text-xs text-brass">
                Equipo completo. Quita a alguien para añadir otro personaje.
              </p>
            )}
          </div>

          <div className="mt-3 flex min-w-0 gap-2 sm:mt-4">
            <input
              ref={inputRef}
              type="search"
              value={filters.query}
              onChange={(e) => setFilter("query", e.target.value)}
              placeholder="Busca por nombre, elemento o vía…"
              aria-label="Buscar personaje"
              className={`h-11 min-w-0 flex-1 rounded-xs border border-line bg-void px-3.5 text-sm text-ivory placeholder:text-mute ${FOCUS_RING}`}
            />
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="picker-filters"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`h-11 shrink-0 cursor-pointer rounded-xs border px-3 text-sm font-medium transition-colors filtros-abiertos:hidden ${
                activeFacets > 0 || filtersOpen
                  ? "border-brass/70 bg-brass/10 text-brass"
                  : "border-line text-mute hover:border-line-strong hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              Filtros{activeFacets > 0 ? ` · ${activeFacets}` : ""}
            </button>
          </div>

          {/* Panel plegado salvo con ancho ≥ md y alto ≥ 58rem (variante `filtros-abiertos` de globals.css); el margen y el padding iguales dejan sitio al anillo de foco, que la máscara recortaría. */}
          <div
            id="picker-filters"
            className={`${filtersOpen ? "grid" : "hidden"} mt-1.5 min-w-0 grid-cols-1 gap-3 max-sm:-mx-1.5 max-sm:px-1.5 max-sm:py-1.5 max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)] sm:mt-3 filtros-abiertos:grid [&>*]:min-w-0`}
          >
            <ElementChips
              value={filters.element}
              onChange={(value) => setFilter("element", value)}
              count={counts.element}
              options={availableElements}
              bleed={false}
              className={WRAP_CHIPS}
            />

            <ChipRow label="Filtrar por vía" bleed={false} className={WRAP_CHIPS}>
              <Chip
                pressed={filters.path === null}
                onClick={() => setFilter("path", null)}
                count={counts.path("all")}
              >
                Todas
              </Chip>
              {availablePaths.map((id) => (
                <Chip
                  key={id}
                  pressed={filters.path === id}
                  onClick={() => setFilter("path", filters.path === id ? null : id)}
                  count={counts.path(id)}
                  empty={counts.path(id) === 0}
                >
                  <PathGlyph path={id} className="size-3.5 shrink-0" />
                  {PATHS[id].label}
                </Chip>
              ))}
            </ChipRow>

            <RarityChips
              value={filters.rarity}
              onChange={(value) => setFilter("rarity", value)}
              rarities={[5, 4]}
              count={counts.rarity}
              className={WRAP_CHIPS}
            />

            {hasFilters && (
              <div>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className={`h-8 rounded-xs border border-line px-2.5 text-xs font-medium text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
                >
                  Restablecer filtros
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 min-h-0 min-w-0 flex-1 overflow-y-auto pr-1 sm:mt-4">
            {filtered.length === 0 ? (
              <div className="border border-dashed border-line px-4 py-8 text-center">
                <p className="text-sm text-mute">Ningún personaje coincide con tu búsqueda.</p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                    className={`mt-3 h-8 rounded-xs border border-brass/70 bg-brass/10 px-3 text-xs font-medium text-brass transition-colors hover:bg-brass/20 ${FOCUS_RING}`}
                  >
                    Restablecer filtros
                  </button>
                )}
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {filtered.map((character) => {
                  const selected = selectedIds.includes(character.id);
                  const loading = loadingId === character.id;
                  const disabled = !selected && (teamFull || loadingId !== null);
                  const element = ELEMENTS[character.element];
                  const path = PATHS[character.path];
                  const rarityStyle = RARITY_STYLE[character.rarity];

                  return (
                    <li key={character.id} className="min-w-0">
                      <button
                        type="button"
                        disabled={disabled}
                        aria-pressed={selected}
                        title={`${character.name} · ${element.label} · ${path.label}`}
                        onClick={() => (selected ? onRemove(character.id) : onSelect(character))}
                        className={`group flex w-full items-center gap-3 rounded-xs border p-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? "cursor-pointer border-brass bg-hull-2 hover:border-rose-400/60"
                            : disabled
                              ? "cursor-not-allowed border-line/50 bg-void/40"
                              : "cursor-pointer border-line bg-void/70 hover:border-brass/70 hover:bg-hull-2"
                        } ${FOCUS_RING}`}
                      >
                        <div
                          className={`relative size-11 shrink-0 overflow-hidden rounded-xs border border-line bg-gradient-to-t ${rarityStyle.strip} to-transparent`}
                        >
                          <Image
                            src={character.icon}
                            alt=""
                            width={44}
                            height={44}
                            sizes="44px"
                            className="size-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`truncate font-body text-sm font-semibold ${disabled ? "text-faint" : "text-ivory"}`}
                            >
                              {character.name}
                            </span>
                            <span className={`shrink-0 font-mono text-xs ${rarityStyle.chip}`}>
                              ★{character.rarity}
                            </span>
                          </div>
                          <div
                            className={`mt-0.5 flex min-w-0 items-center gap-2.5 overflow-hidden text-xs ${disabled ? "text-faint" : "text-mute"}`}
                          >
                            <span className="shrink-0" style={{ color: disabled ? undefined : element.text }}>
                              {element.label}
                            </span>
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <PathGlyph path={character.path} className="size-3 shrink-0" />
                              <span className="truncate">{path.label}</span>
                            </span>
                          </div>
                        </div>
                        {selected ? (
                          <>
                            <span className="shrink-0 rounded-xs border border-brass bg-brass/15 px-2.5 py-1 font-mono text-xs font-medium text-brass group-hover:hidden group-focus-visible:hidden">
                              ✓ En equipo
                            </span>
                            <span className="hidden shrink-0 rounded-xs border border-rose-400/60 bg-rose-400/10 px-2.5 py-1 font-mono text-xs font-medium text-rose-300 group-hover:inline group-focus-visible:inline">
                              ✕ Quitar
                            </span>
                          </>
                        ) : (
                          <span
                            className={`shrink-0 rounded-xs border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                              disabled
                                ? "border-line/50 text-faint"
                                : "border-brass/60 bg-brass/10 text-brass group-hover:border-brass group-hover:bg-brass/20"
                            }`}
                          >
                            {loading ? "Cargando…" : "+ Añadir"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
