"use client";

import { useMemo, useState } from "react";
import { ElementChips } from "../../../core/components/filters/ElementChips";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { PathRail } from "../../../core/components/filters/PathRail";
import { RarityChips } from "../../../core/components/filters/RarityChips";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { SortSelect } from "../../../core/components/filters/SortSelect";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { useScrollToResults } from "../../../core/hooks/useScrollToResults";
import { useSyncFiltersToUrl } from "../../../core/hooks/useUrlFilters";
import { facetCounts, normalize } from "../../../core/utils/facets";
import {
  ELEMENT_ORDER,
  ELEMENTS,
  PATHS,
  PATH_ORDER,
  type Rarity,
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

/** Aplica todos los filtros salvo `skip`, para calcular cuántos quedan en cada opción. */
function matches(c: CharacterCardData, f: CharacterFilters, skip?: Facet) {
  if (skip !== "element" && f.element && c.element !== f.element) return false;
  if (skip !== "path" && f.path && c.path !== f.path) return false;
  if (skip !== "rarity" && f.rarity && c.rarity !== f.rarity) return false;
  const q = normalize(f.query.trim());
  if (q) {
    const haystack = normalize(
      `${c.name} ${ELEMENTS[c.element].label} ${PATHS[c.path].label}`,
    );
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export function CharacterDirectory({ characters, initialFilters }: CharacterDirectoryProps) {
  const [filters, setFilters] = useState<CharacterFilters>(initialFilters);
  const set = (patch: Partial<CharacterFilters>) => setFilters((f) => ({ ...f, ...patch }));
  useSyncFiltersToUrl(filters, filtersToSearch);

  const visible = useMemo(() => {
    const list = characters.filter((c) => matches(c, filters));
    return list.sort((a, b) =>
      filters.sort === "name"
        ? a.name.localeCompare(b.name, "es")
        : b.rarity - a.rarity || a.name.localeCompare(b.name, "es"),
    );
  }, [characters, filters]);

  const counts = useMemo(
    () => ({
      element: facetCounts(characters, filters, matches, "element", (c) => c.element),
      path: facetCounts(characters, filters, matches, "path", (c) => c.path),
      rarity: facetCounts(characters, filters, matches, "rarity", (c): Rarity => c.rarity),
    }),
    [characters, filters],
  );

  // Vías y elementos presentes en todo el catálogo (no cambian con los filtros).
  const availablePaths = useMemo(
    () => PATH_ORDER.filter((id) => characters.some((c) => c.path === id)),
    [characters],
  );
  const availableElements = useMemo(
    () => ELEMENT_ORDER.filter((id) => characters.some((c) => c.element === id)),
    [characters],
  );

  const hasFilters = filtersToSearch({ ...filters, sort: DEFAULT_FILTERS.sort }) !== "";
  const resetFilters = () => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
  const resultsRef = useScrollToResults<HTMLDivElement>(filtersToSearch(filters));

  return (
    <>
      <SkyOrbits />
      <div className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 md:px-6 md:pt-10 md:pb-[72px]">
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

        <div className="mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)] menu:gap-7">
          <PathRail
            value={filters.path}
            onChange={(path) => set({ path })}
            options={availablePaths}
            count={counts.path}
            className="max-menu:hidden"
          />

          <section aria-label="Catálogo" className="min-w-0">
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

            <div ref={resultsRef} className="scroll-mt-[calc(var(--filter-bar-h,0px)+12px)]">
              <ResultsBar canReset={hasFilters} onReset={resetFilters}>
                {visible.length} {visible.length === 1 ? "personaje" : "personajes"}
              </ResultsBar>

              {visible.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5 md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] md:gap-x-[18px] md:gap-y-5">
                  {visible.map((c, i) => (
                    <li key={c.id}>
                      <CharacterCard character={c} priority={i < 6} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="Ningún personaje coincide con esos filtros."
                  hint="Quita algún filtro o prueba con otro nombre."
                  onReset={resetFilters}
                />
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
