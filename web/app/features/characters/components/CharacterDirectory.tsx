"use client";

import { useMemo } from "react";
import { ElementChips } from "../../../core/components/filters/ElementChips";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { PathRail } from "../../../core/components/filters/PathRail";
import { RarityChips } from "../../../core/components/filters/RarityChips";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { SortSelect } from "../../../core/components/filters/SortSelect";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { CardGrid } from "../../../core/components/CardGrid";
import { CatalogLayout } from "../../../core/components/CatalogLayout";
import { useCatalogFilters, type FacetSpec } from "../../../core/hooks/useCatalogFilters";
import {
  ELEMENT_ORDER,
  ELEMENTS,
  PATHS,
  PATH_ORDER,
} from "../../../core/utils/game.meta";
import type {
  CharacterCardData,
  CharacterFilters,
  CharacterSort,
} from "../interfaces/character.interface";
import { DEFAULT_FILTERS, filtersToSearch } from "../utils/character.adapter";
import type { CharacterRarity } from "../utils/character.meta";
import { CharacterCard } from "./CharacterCard";

interface CharacterDirectoryProps {
  characters: CharacterCardData[];
  initialFilters: CharacterFilters;
}

type Facet = "element" | "path" | "rarity";

const RARITIES = [5, 4] as const;

const SORT_OPTIONS: readonly { value: CharacterSort; label: string }[] = [
  { value: "rarity", label: "Rareza" },
  { value: "name", label: "Nombre (A–Z)" },
];

// Filtros que "Restablecer filtros" conserva.
const KEEP_ON_RESET: readonly (keyof CharacterFilters)[] = ["sort"];

/** Aplica todos los filtros de faceta salvo `skip`, para calcular cuántos quedan en cada opción. */
function matchesFacets(c: CharacterCardData, f: CharacterFilters, skip?: Facet) {
  if (skip !== "element" && f.element && c.element !== f.element) return false;
  if (skip !== "path" && f.path && c.path !== f.path) return false;
  if (skip !== "rarity" && f.rarity && c.rarity !== f.rarity) return false;
  return true;
}

/** Texto en el que busca el campo de búsqueda. */
const searchText = (c: CharacterCardData) =>
  `${c.name} ${ELEMENTS[c.element].label} ${PATHS[c.path].label}`;

const FACETS = {
  element: { skip: "element", key: (c) => c.element },
  path: { skip: "path", key: (c) => c.path },
  rarity: { skip: "rarity", key: (c) => c.rarity },
} satisfies Record<Facet, FacetSpec<CharacterCardData, Facet>>;

const COMPARATORS: Record<CharacterSort, (a: CharacterCardData, b: CharacterCardData) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, "es"),
  rarity: (a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name, "es"),
};

const compare = (f: CharacterFilters) => COMPARATORS[f.sort];

export function CharacterDirectory({ characters, initialFilters }: CharacterDirectoryProps) {
  const { filters, set, visible, counts, hasFilters, resetFilters, resultsRef } =
    useCatalogFilters({
      items: characters,
      initialFilters,
      defaultFilters: DEFAULT_FILTERS,
      toSearch: filtersToSearch,
      keepOnReset: KEEP_ON_RESET,
      searchText,
      matchesFacets,
      facets: FACETS,
      compare,
    });

  // Vías y elementos presentes en todo el catálogo (no cambian con los filtros).
  const availablePaths = useMemo(
    () => PATH_ORDER.filter((id) => characters.some((c) => c.path === id)),
    [characters],
  );
  const availableElements = useMemo(
    () => ELEMENT_ORDER.filter((id) => characters.some((c) => c.element === id)),
    [characters],
  );

  return (
    <CatalogLayout
      header={
        <PageHeader
          title="Directorio de personajes"
          description={`Los ${characters.length} personajes de Honkai: Star Rail. Filtra por elemento, vía o rareza y abre cualquiera para ver sus estadísticas y habilidades.`}
        >
          <SearchInput
            value={filters.query}
            onChange={(query) => set({ query })}
            label="Buscar personajes"
            placeholder="Buscar por nombre, elemento o vía"
          />
        </PageHeader>
      }
      rail={
        <PathRail
          value={filters.path}
          onChange={(path) => set({ path })}
          options={availablePaths}
          count={counts.path}
          className="max-menu:hidden"
        />
      }
      filters={
        <StickyFilterBar
          mobileLead={
            <PathRail
              value={filters.path}
              onChange={(path) => set({ path })}
              options={availablePaths}
              count={counts.path}
              className="menu:hidden"
            />
          }
        >
          <div className="flex items-center justify-between gap-x-4 max-menu:flex-nowrap menu:flex-wrap menu:gap-y-3">
            <RarityChips
              value={filters.rarity}
              // Solo se ofrecen 5★ y 4★, así que el valor siempre es un CharacterRarity.
              onChange={(rarity) => set({ rarity: rarity as CharacterRarity | null })}
              rarities={RARITIES}
              count={counts.rarity}
              className="max-menu:min-w-0 max-menu:flex-1"
            />
            <SortSelect
              value={filters.sort}
              onChange={(sort) => set({ sort })}
              options={SORT_OPTIONS}
            />
          </div>

          <ElementChips
            value={filters.element}
            onChange={(element) => set({ element })}
            options={availableElements}
            count={counts.element}
          />
        </StickyFilterBar>
      }
      resultsBar={
        <ResultsBar canReset={hasFilters} onReset={resetFilters}>
          {visible.length} {visible.length === 1 ? "personaje" : "personajes"}
        </ResultsBar>
      }
      resultsRef={resultsRef}
    >
      {visible.length > 0 ? (
        <>
          <h2 className="sr-only">Personajes</h2>
          <CardGrid>
            {visible.map((c, i) => (
              <li key={c.id}>
                <CharacterCard character={c} priority={i < 6} />
              </li>
            ))}
          </CardGrid>
        </>
      ) : (
        <EmptyState
          title="Ningún personaje coincide con esos filtros."
          hint="Quita algún filtro o prueba con otro nombre."
          onReset={resetFilters}
        />
      )}
    </CatalogLayout>
  );
}
