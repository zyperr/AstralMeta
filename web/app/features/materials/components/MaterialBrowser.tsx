"use client";

import { useMemo } from "react";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { CardGrid } from "../../../core/components/CardGrid";
import { CatalogLayout } from "../../../core/components/CatalogLayout";
import { Stars } from "../../../core/components/Stars";
import { useCatalogFilters, type FacetSpec } from "../../../core/hooks/useCatalogFilters";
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

/** Texto en el que busca el campo de búsqueda. */
const searchText = (m: Material) => m.name;

/** Aplica todos los filtros de faceta salvo `skip`, para calcular cuántos quedan en cada opción. */
function matchesFacets(m: Material, f: MaterialFilters, skip?: Facet) {
  if (skip !== "group" && f.group && m.group !== f.group) return false;
  if (skip !== "rarity" && f.rarity && m.rarity !== f.rarity) return false;
  if (skip !== "simulated" && f.simulatedUniverse && !m.simulatedUniverse) return false;
  return true;
}

const FACETS = {
  group: { skip: "group", key: (m) => m.group },
  rarity: { skip: "rarity", key: (m) => m.rarity },
  simulated: { skip: "simulated", key: (m) => (m.simulatedUniverse ? "yes" : "no") },
} satisfies Record<Facet, FacetSpec<Material, Facet>>;

export function MaterialBrowser({ materials, initialFilters }: MaterialBrowserProps) {
  const { filters, set, visible, counts, hasFilters, resetFilters, resultsRef } =
    useCatalogFilters({
      items: materials,
      initialFilters,
      defaultFilters: DEFAULT_FILTERS,
      toSearch: filtersToSearch,
      searchText,
      matchesFacets,
      facets: FACETS,
    });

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
  const sections = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        items: visible.filter((m) => m.group === group).sort(byRarityThenName),
      })).filter((section) => section.items.length > 0),
    [visible],
  );
  const total = sections.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <CatalogLayout
      header={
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
      }
      filters={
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
      }
      resultsBar={
        <ResultsBar canReset={hasFilters} onReset={resetFilters}>
          {total} {total === 1 ? "material" : "materiales"}
        </ResultsBar>
      }
      resultsRef={resultsRef}
    >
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
              <CardGrid size="sm">
                {items.map((material) => (
                  <li key={material.id}>
                    <MaterialCard material={material} />
                  </li>
                ))}
              </CardGrid>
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
    </CatalogLayout>
  );
}
