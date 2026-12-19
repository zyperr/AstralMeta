"use client";

import { useCallback, useMemo, useState } from "react";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { Stars } from "../../../core/components/Stars";
import { useScrollToResults } from "../../../core/hooks/useScrollToResults";
import { useSyncFiltersToUrl } from "../../../core/hooks/useUrlFilters";
import { facetCounts, normalize } from "../../../core/utils/facets";
import type { Material, MaterialFilters } from "../interfaces/material.interface";
import { DEFAULT_FILTERS, filtersToSearch } from "../utils/material.adapter";
import { GROUP_LABEL, GROUP_ORDER, RARITY_ORDER, RARITY_TEXT } from "../utils/material.utils";
import { MaterialCard } from "./MaterialCard";

type Facet = "group" | "rarity" | "simulated";

interface MaterialBrowserProps {
  materials: Material[];
  initialFilters: MaterialFilters;
}

const byRarityThenName = (a: Material, b: Material) =>
  b.rarity - a.rarity || a.name.localeCompare(b.name, "es");

export function MaterialBrowser({ materials, initialFilters }: MaterialBrowserProps) {
  const [filters, setFilters] = useState<MaterialFilters>(initialFilters);
  const set = (patch: Partial<MaterialFilters>) => setFilters((f) => ({ ...f, ...patch }));
  useSyncFiltersToUrl(filters, filtersToSearch);

  const searchIndex = useMemo(
    () => new Map(materials.map((m) => [m.id, normalize(m.name)])),
    [materials],
  );

  /** Aplica todos los filtros salvo `skip`, para calcular cuántos quedan en cada opción. */
  const matches = useCallback(
    (m: Material, f: MaterialFilters, skip?: Facet) => {
      if (skip !== "group" && f.group && m.group !== f.group) return false;
      if (skip !== "rarity" && f.rarity && m.rarity !== f.rarity) return false;
      if (skip !== "simulated" && f.simulatedUniverse && !m.simulatedUniverse) return false;
      const q = normalize(f.query.trim());
      return !q || (searchIndex.get(m.id)?.includes(q) ?? false);
    },
    [searchIndex],
  );

  const counts = useMemo(
    () => ({
      group: facetCounts(materials, filters, matches, "group", (m) => m.group),
      rarity: facetCounts(materials, filters, matches, "rarity", (m) => m.rarity),
      simulated: facetCounts(materials, filters, matches, "simulated", (m) =>
        m.simulatedUniverse ? "yes" : "no",
      ),
    }),
    [materials, filters, matches],
  );

  // Opciones presentes en todo el catálogo (no cambian con los filtros).
  const availableGroups = useMemo(
    () => GROUP_ORDER.filter((g) => materials.some((m) => m.group === g)),
    [materials],
  );
  const availableRarities = useMemo(
    () => RARITY_ORDER.filter((r) => materials.some((m) => m.rarity === r)),
    [materials],
  );

  // El chip solo aparece si algún material del catálogo tiene la etiqueta (o ya está activo por la URL).
  const hasSimulated = useMemo(() => materials.some((m) => m.simulatedUniverse), [materials]);

  // Resultados agrupados por tipo de material, en el orden de GROUP_ORDER.
  const sections = useMemo(() => {
    const visible = materials.filter((m) => matches(m, filters));
    return GROUP_ORDER.map((group) => ({
      group,
      items: visible.filter((m) => m.group === group).sort(byRarityThenName),
    })).filter((section) => section.items.length > 0);
  }, [materials, filters, matches]);
  const total = sections.reduce((sum, s) => sum + s.items.length, 0);

  const hasFilters = filtersToSearch(filters) !== "";
  const resetFilters = () => setFilters(DEFAULT_FILTERS);
  const resultsRef = useScrollToResults<HTMLDivElement>(filtersToSearch(filters));

  return (
    <>
      <SkyOrbits />
      <div className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 md:px-6 md:pt-10 md:pb-[72px]">
        <PageHeader
          title="Materiales de progresión"
          description="Consulta de dónde sale cada material de ascensión, rastros y experiencia: dominios, niveles de Equilibrio y enemigos."
        >
          <SearchInput
            value={filters.query}
            onChange={(query) => set({ query })}
            label="Buscar materiales"
            placeholder="Buscar por nombre"
          />
        </PageHeader>

        <section aria-label="Catálogo" className="mt-7 min-w-0">
          <StickyFilterBar>
            <ChipRow label="Filtrar por tipo de material">
              <Chip
                pressed={filters.group === null}
                onClick={() => set({ group: null })}
                count={counts.group("all")}
              >
                Todos
              </Chip>
              {availableGroups.map((group) => (
                <Chip
                  key={group}
                  pressed={filters.group === group}
                  onClick={() => set({ group: filters.group === group ? null : group })}
                  count={counts.group(group)}
                  empty={counts.group(group) === 0}
                >
                  {GROUP_LABEL[group]}
                </Chip>
              ))}
            </ChipRow>

            <ChipRow label="Filtrar por rareza">
              <Chip
                pressed={filters.rarity === null}
                onClick={() => set({ rarity: null })}
                count={counts.rarity("all")}
              >
                Todas
              </Chip>
              {availableRarities.map((n) => (
                <Chip
                  key={n}
                  pressed={filters.rarity === n}
                  onClick={() => set({ rarity: filters.rarity === n ? null : n })}
                  count={counts.rarity(n)}
                  empty={counts.rarity(n) === 0}
                >
                  <span aria-hidden="true">{n}</span>
                  <Stars count={1} size={13} decorative className={RARITY_TEXT[n]} />
                  <span className="sr-only">{n} estrellas</span>
                </Chip>
              ))}
            </ChipRow>

            {(hasSimulated || filters.simulatedUniverse) && (
              <ChipRow label="Filtrar por modo de obtención">
                <Chip
                  pressed={filters.simulatedUniverse}
                  onClick={() => set({ simulatedUniverse: !filters.simulatedUniverse })}
                  count={counts.simulated("yes")}
                  empty={counts.simulated("yes") === 0}
                >
                  Universo Simulado
                </Chip>
              </ChipRow>
            )}
          </StickyFilterBar>

          <div ref={resultsRef} className="scroll-mt-[calc(var(--filter-bar-h,0px)+12px)]">
            <ResultsBar canReset={hasFilters} onReset={resetFilters}>
              {total} {total === 1 ? "material" : "materiales"}
            </ResultsBar>

            {sections.length > 0 ? (
              <div className="grid gap-8">
                {sections.map(({ group, items }) => (
                  <section key={group} aria-labelledby={`grupo-${group}`}>
                    <h2
                      id={`grupo-${group}`}
                      className="mb-3 font-display text-xl font-semibold text-ivory"
                    >
                      {GROUP_LABEL[group]}
                      <span className="ml-2 font-mono text-sm font-normal text-mute">
                        {items.length}
                      </span>
                    </h2>
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] md:gap-x-[18px] md:gap-y-5">
                      {items.map((material) => (
                        <li key={material.id}>
                          <MaterialCard material={material} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Ningún material coincide con esos filtros."
                hint="Quita algún filtro o prueba con otro nombre."
                onReset={resetFilters}
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
