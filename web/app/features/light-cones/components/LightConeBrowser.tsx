"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { PathRail } from "../../../core/components/filters/PathRail";
import { RarityChips } from "../../../core/components/filters/RarityChips";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { SearchInput } from "../../../core/components/filters/SearchInput";
import { SortSelect } from "../../../core/components/filters/SortSelect";
import { gameTextToPlain } from "../../../core/utils/game-text";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { CardGrid } from "../../../core/components/CardGrid";
import { CatalogLayout } from "../../../core/components/CatalogLayout";
import { useCatalogFilters, type FacetSpec } from "../../../core/hooks/useCatalogFilters";
import { useModalBehavior } from "../../../core/hooks/useModalBehavior";
import { PATHS, PATH_ORDER } from "../../../core/utils/game.meta";
import type {
  LightCone,
  LightConeCatalog,
  LightConeFilters,
  LightConeSort,
  Superimposition,
} from "../interfaces/light-cone.interface";
import { DEFAULT_FILTERS, filtersToSearch } from "../utils/light-cone.adapter";
import { BONUS_LABEL, BONUS_ORDER } from "../utils/light-cone.utils";
import { LightConeCard } from "./LightConeCard";
import { LightConeDetail } from "./LightConeDetail";

type Facet = "path" | "rarity" | "bonus";

const SORT_LABEL: Record<LightConeSort, string> = {
  rarity: "Rareza",
  pick: "Más usados",
  name: "Nombre",
};

const SORTERS: Record<LightConeSort, (a: LightCone, b: LightCone) => number> = {
  rarity: (a, b) =>
    b.rarity - a.rarity ||
    (b.pickRate ?? 0) - (a.pickRate ?? 0) ||
    a.name.localeCompare(b.name, "es"),
  pick: (a, b) => (b.pickRate ?? 0) - (a.pickRate ?? 0),
  name: (a, b) => a.name.localeCompare(b.name, "es"),
};

const RARITIES = [5, 4, 3] as const;

const MOBILE_QUERY = "(max-width: 1199px)";

// Filtros que "Restablecer filtros" conserva.
const KEEP_ON_RESET: readonly (keyof LightConeFilters)[] = ["sort"];

/**
 * Elementos que cuentan para el foco atrapado de la hoja móvil: el detalle tiene el botón de
 * cierre y un radiogroup de superposición. Con Tab solo se alcanza la radio marcada, así que
 * las no marcadas no cuentan como primer/último focusable (si se contaran, Tab desde la radio
 * marcada escaparía de la hoja).
 */
const SHEET_FOCUSABLE =
  'button:not([disabled]), a[href], input:not([type="radio"]), input[type="radio"]:checked';

/** Texto en el que busca el campo de búsqueda. */
const searchText = (c: LightCone) =>
  [
    c.name,
    c.signatureOf ?? "",
    PATHS[c.path].label,
    c.passive.name,
    gameTextToPlain(c.passive.desc),
    ...c.carriers.map((carrier) => carrier.name),
  ].join(" ");

/** Aplica todos los filtros de faceta salvo `skip`, para calcular cuántos quedan en cada opción. */
function matchesFacets(c: LightCone, f: LightConeFilters, skip?: Facet) {
  if (skip !== "path" && f.path && c.path !== f.path) return false;
  if (skip !== "rarity" && f.rarity && c.rarity !== f.rarity) return false;
  if (skip !== "bonus" && f.bonus && !c.bonuses.includes(f.bonus)) return false;
  return true;
}

const FACETS = {
  path: { skip: "path", key: (c) => c.path },
  rarity: { skip: "rarity", key: (c) => c.rarity },
  bonus: { skip: "bonus", key: (c) => c.bonuses },
} satisfies Record<Facet, FacetSpec<LightCone, Facet>>;

const compare = (f: LightConeFilters) => SORTERS[f.sort];

interface LightConeBrowserProps {
  catalog: LightConeCatalog;
  initialFilters: LightConeFilters;
  /** Cono que debe quedar seleccionado al montar (p. ej. al llegar desde el buscador global). */
  initialSelectedId?: string | null;
}

export function LightConeBrowser({
  catalog,
  initialFilters,
  initialSelectedId = null,
}: LightConeBrowserProps) {
  const { items, patch } = catalog;

  // "Más usados" solo tiene sentido si algún cono trae la tasa de uso.
  const hasPickRate = useMemo(() => items.some((c) => c.pickRate !== undefined), [items]);

  const { filters, set, visible, counts, hasFilters, resetFilters, resultsRef } =
    useCatalogFilters({
      items,
      initialFilters: () =>
        initialFilters.sort === "pick" && !hasPickRate
          ? { ...initialFilters, sort: DEFAULT_FILTERS.sort }
          : initialFilters,
      defaultFilters: DEFAULT_FILTERS,
      toSearch: filtersToSearch,
      keepOnReset: KEEP_ON_RESET,
      searchText,
      matchesFacets,
      facets: FACETS,
      compare,
    });

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [level, setLevel] = useState<Superimposition>(1);
  const [sheetOpen, setSheetOpen] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Vías presentes en todo el catálogo (no cambian con los filtros).
  const availablePaths = useMemo(
    () => PATH_ORDER.filter((id) => items.some((c) => c.path === id)),
    [items],
  );

  const sortOptions = useMemo(
    () =>
      (Object.keys(SORT_LABEL) as LightConeSort[])
        .filter((key) => key !== "pick" || hasPickRate)
        .map((key) => ({ value: key, label: SORT_LABEL[key] })),
    [hasPickRate],
  );

  const availableBonuses = useMemo(
    () => BONUS_ORDER.filter((b) => items.some((c) => c.bonuses.includes(b))),
    [items],
  );

  // Si el cono elegido queda fuera de los filtros, se muestra el primero de la lista.
  const selected = visible.find((c) => c.id === selectedId) ?? visible[0] ?? null;

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    if (window.matchMedia(MOBILE_QUERY).matches) {
      setSheetOpen(true);
    }
  }, []);

  const closeSheet = useCallback(() => setSheetOpen(false), []);

  // En móvil el detalle va en una hoja: si se llegó con un cono elegido, se abre sola.
  // El componente se remonta (key) cuando cambia el cono de la URL, así que basta al montar.
  useEffect(() => {
    if (!initialSelectedId) return;
    const frame = requestAnimationFrame(() => {
      if (!window.matchMedia(MOBILE_QUERY).matches) return;
      setSheetOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [initialSelectedId]);

  // Hoja del detalle en móvil: foco en el botón de cierre y atrapado dentro de la hoja,
  // Escape, scroll bloqueado y foco devuelto.
  useModalBehavior({
    open: sheetOpen,
    onClose: closeSheet,
    initialFocusRef: closeRef,
    containerRef: sheetRef,
    trapFocus: true,
    focusableSelector: SHEET_FOCUSABLE,
  });

  return (
    <>
      <CatalogLayout
        header={
          <PageHeader
            title="Conos de luz"
            patch={patch}
            description="Compara el efecto pasivo y las estadísticas base. La superposición que elijas se mantiene al cambiar de cono."
          >
            <SearchInput
              value={filters.query}
              onChange={(query) => set({ query })}
              label="Buscar conos de luz"
              placeholder="Buscar por nombre o efecto"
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
                onChange={(rarity) => set({ rarity })}
                rarities={RARITIES}
                count={counts.rarity}
                className="max-menu:min-w-0 max-menu:flex-1"
              />
              <SortSelect
                value={filters.sort}
                onChange={(sort) => set({ sort })}
                options={sortOptions}
              />
            </div>

            {availableBonuses.length > 0 && (
              <ChipRow label="Filtrar por bonificación">
                {availableBonuses.map((b) => (
                  <Chip
                    key={b}
                    pressed={filters.bonus === b}
                    onClick={() => set({ bonus: filters.bonus === b ? null : b })}
                    count={counts.bonus(b)}
                    empty={counts.bonus(b) === 0}
                  >
                    {BONUS_LABEL[b]}
                  </Chip>
                ))}
              </ChipRow>
            )}
          </StickyFilterBar>
        }
        resultsBar={
          <ResultsBar canReset={hasFilters} onReset={resetFilters}>
            {visible.length} {visible.length === 1 ? "cono de luz" : "conos de luz"}
          </ResultsBar>
        }
        resultsRef={resultsRef}
        detail={{
          label: "Detalle del cono seleccionado",
          children: selected && (
            <LightConeDetail cone={selected} level={level} onLevelChange={setLevel} />
          ),
        }}
      >
        <>
          <h2 className="sr-only">Catálogo de conos de luz</h2>
          {visible.length > 0 ? (
            <CardGrid>
              {visible.map((cone, i) => (
                <li key={cone.id}>
                  <LightConeCard
                    cone={cone}
                    selected={cone.id === selected?.id}
                    onSelect={handleSelect}
                    priority={i < 4}
                  />
                </li>
              ))}
            </CardGrid>
          ) : (
            <EmptyState
              title="Ningún cono coincide con esos filtros."
              hint="Quita algún filtro o prueba con otro nombre."
              onReset={resetFilters}
            />
          )}
        </>
      </CatalogLayout>

      {sheetOpen && selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de ${selected.name}`}
          className="fixed inset-0 z-50 flex items-end justify-center menu:hidden"
        >
          <div
            aria-hidden="true"
            onClick={closeSheet}
            className="absolute inset-0 bg-[#05060f]/80 motion-safe:animate-[fade_0.2s_ease-out]"
          />
          <div
            ref={sheetRef}
            className="relative max-h-[90vh] w-[min(560px,100%)] overflow-y-auto overscroll-contain [--cut:18px] motion-safe:animate-[rise_0.26s_cubic-bezier(0.2,0.8,0.2,1)]"
          >
            <LightConeDetail
              cone={selected}
              level={level}
              onLevelChange={setLevel}
              onClose={closeSheet}
              closeRef={closeRef}
            />
          </div>
        </div>
      )}
    </>
  );
}
