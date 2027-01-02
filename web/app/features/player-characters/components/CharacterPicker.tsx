"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { ElementChips } from "../../../core/components/filters/ElementChips";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { RarityChips } from "../../../core/components/filters/RarityChips";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { Stars } from "../../../core/components/Stars";
import { OkIcon } from "../../../core/components/StatusIcons";
import { type FacetSpec, useCatalogFilters } from "../../../core/hooks/useCatalogFilters";
import { ELEMENT_ORDER, ELEMENTS, PATH_ORDER, PATHS } from "../../../core/utils/game.meta";
import { PRIMARY_BUTTON } from "../../../core/utils/form-ui";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PickerCharacter } from "../interfaces/character-editor.interface";
import {
  DEFAULT_PICKER_FILTERS,
  matchesPicker,
  type PickerFacet,
  type PickerFilters,
  pickerFiltersToSearch,
  pickerTarget,
} from "../utils/picker.filters";
import { ArrowIcon } from "./GameIcons";
import { CatalogImage } from "./CatalogImage";

interface CharacterPickerProps {
  characters: PickerCharacter[];
  /** Los que ya tiene guardados: se editan en lugar de repetirse (R27). */
  ownedIds: number[];
  initialFilters: PickerFilters;
}

const FACETS = {
  path: { skip: "path", key: (c) => c.path },
  element: { skip: "element", key: (c) => c.element },
  rarity: { skip: "rarity", key: (c) => c.rarity },
} satisfies Record<PickerFacet, FacetSpec<PickerCharacter, PickerFacet>>;

const RARITIES = [5, 4] as const;
/** R42: los filtros también son botones de 48 px (los de los demás catálogos miden menos). */
const CHIP_48 = "[&>button]:h-12!";
const searchText = (c: PickerCharacter) => `${c.name} ${ELEMENTS[c.element].label} ${PATHS[c.path].label}`;

/**
 * Elegir el personaje por su retrato, con los filtros de siempre (R36). El conteo de cada opción reacciona a
 * los demás filtros. Elegir uno ya guardado dice "Ya lo tenés" y abre su edición (R27). La barra de abajo es
 * propia de esta pantalla: por eso en el móvil no hay navegación inferior.
 */
export function CharacterPicker({ characters, ownedIds, initialFilters }: CharacterPickerProps) {
  const owned = useMemo(() => new Set(ownedIds), [ownedIds]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { filters, set, visible, counts, hasFilters, resetFilters } = useCatalogFilters({
    items: characters,
    initialFilters,
    defaultFilters: DEFAULT_PICKER_FILTERS,
    toSearch: pickerFiltersToSearch,
    searchText,
    matchesFacets: matchesPicker,
    facets: FACETS,
  });

  const availablePaths = useMemo(() => PATH_ORDER.filter((id) => characters.some((c) => c.path === id)), [characters]);
  const availableElements = useMemo(() => ELEMENT_ORDER.filter((id) => characters.some((c) => c.element === id)), [characters]);
  const selected = characters.find((c) => c.id === selectedId) ?? null;
  const target = selected ? pickerTarget(selected.id, owned) : null;

  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 pt-3 pb-48 md:pt-8">
        <Link
          href={ROUTES.misPersonajes}
          className={`-ml-2 inline-flex min-h-12 items-center gap-1 px-2 text-sm font-semibold text-brass ${FOCUS_RING}`}
        >
          <ArrowIcon direction="back" />
          Mis personajes
        </Link>

        <header className={`${PAGE_HEADER_CLASS} mt-2`}>
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.8rem,6vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
              Elegí un personaje
            </h1>
            <p className="mt-2 text-[15px] text-mute">Tocá su retrato. Si ya lo tenés, lo editás en lugar de repetirlo.</p>
          </div>
        </header>

        <div className="mt-5 flex flex-col gap-3">
          <SearchInput value={filters.query} onChange={(query) => set({ query })} label="Buscar personajes" placeholder="Buscar por nombre, elemento o vía" />
          <ChipRow label="Filtrar por vía" className={CHIP_48}>
            <Chip pressed={filters.path === null} onClick={() => set({ path: null })} count={counts.path("all")}>
              Todas
            </Chip>
            {availablePaths.map((id) => (
              <Chip
                key={id}
                pressed={filters.path === id}
                onClick={() => set({ path: filters.path === id ? null : id })}
                count={counts.path(id)}
                empty={counts.path(id) === 0}
              >
                <PathGlyph path={id} className="size-4" />
                {PATHS[id].label}
              </Chip>
            ))}
          </ChipRow>
          <ElementChips value={filters.element} onChange={(element) => set({ element })} options={availableElements} count={counts.element} className={CHIP_48} />
          <RarityChips
            value={filters.rarity}
            onChange={(rarity) => set({ rarity: rarity as 4 | 5 | null })}
            rarities={RARITIES}
            count={counts.rarity}
            className={CHIP_48}
          />
        </div>

        <ResultsBar canReset={hasFilters} onReset={resetFilters}>
          {visible.length} {visible.length === 1 ? "personaje" : "personajes"}
          {hasFilters ? " con estos filtros" : ""}
        </ResultsBar>

        {visible.length === 0 ? (
          <p className="border border-dashed border-line-strong px-5 py-6 text-sm text-mute" role="status">
            <b className="font-semibold text-ivory">Ningún personaje cumple esos filtros.</b> Quitá uno para ver más.
          </p>
        ) : (
          <>
            <h2 className="sr-only">Personajes</h2>
            <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {visible.map((c) => {
                const has = owned.has(c.id);
                const pressed = selectedId === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-pressed={pressed}
                      aria-label={`${c.name}, ${c.rarity} estrellas, ${PATHS[c.path].label}, ${ELEMENTS[c.element].label}${has ? ", ya guardado" : ""}`}
                      onClick={() => setSelectedId(pressed ? null : c.id)}
                      className={`flex min-h-12 w-full flex-col items-center gap-1.5 rounded-xs border p-2 text-center transition-colors hover:border-brass ${
                        pressed ? "border-brass bg-hull-2" : "border-line bg-hull"
                      } ${FOCUS_RING}`}
                    >
                      <span className="relative">
                        <CatalogImage src={c.icon} size={72} />
                        {has && (
                          <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-brass text-void">
                            <OkIcon className="size-3" />
                          </span>
                        )}
                      </span>
                      <span className="w-full text-[13px] leading-tight font-semibold break-words">{c.name}</span>
                      <Stars count={c.rarity} size={11} className="text-gold" />
                      {has && <span className="text-[11px] leading-none font-semibold text-brass">Ya lo tenés</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-hull-2 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-3">
          <p className="text-center text-sm text-soft" role="status">
            {selected && target
              ? target.owned
                ? `Ya tenés a ${selected.name}: la vas a editar, no se repite.`
                : "Vas a empezar con el cono recomendado, si tiene."
              : "Todavía no elegiste ninguno."}
          </p>
          {selected && target ? (
            <Link href={target.href} className={PRIMARY_BUTTON}>
              {target.owned ? `Editar a ${selected.name}` : `Agregar a ${selected.name}`}
            </Link>
          ) : (
            <button type="button" aria-disabled="true" className={`${PRIMARY_BUTTON} aria-disabled:cursor-default aria-disabled:border-line aria-disabled:bg-hull aria-disabled:text-soft aria-disabled:hover:bg-hull aria-disabled:hover:border-line`}>
              Elegí un personaje
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
