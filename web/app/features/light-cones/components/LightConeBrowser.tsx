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
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { useScrollToResults } from "../../../core/hooks/useScrollToResults";
import { useSyncFiltersToUrl } from "../../../core/hooks/useUrlFilters";
import { facetCounts, normalize } from "../../../core/utils/facets";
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

  const [filters, setFilters] = useState<LightConeFilters>(() =>
    initialFilters.sort === "pick" && !hasPickRate
      ? { ...initialFilters, sort: DEFAULT_FILTERS.sort }
      : initialFilters,
  );
  const set = (patch: Partial<LightConeFilters>) => setFilters((f) => ({ ...f, ...patch }));
  useSyncFiltersToUrl(filters, filtersToSearch);

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [level, setLevel] = useState<Superimposition>(1);
  const [sheetOpen, setSheetOpen] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const searchIndex = useMemo(
    () =>
      new Map(
        items.map((c) => [
          c.id,
          normalize(
            [
              c.name,
              c.signatureOf ?? "",
              PATHS[c.path].label,
              c.passive.name,
              gameTextToPlain(c.passive.desc),
              ...c.carriers.map((carrier) => carrier.name),
            ].join(" "),
          ),
        ]),
      ),
    [items],
  );

  /** Aplica todos los filtros salvo `skip`, para calcular cuántos quedan en cada opción. */
  const matches = useCallback(
    (c: LightCone, f: LightConeFilters, skip?: Facet) => {
      if (skip !== "path" && f.path && c.path !== f.path) return false;
      if (skip !== "rarity" && f.rarity && c.rarity !== f.rarity) return false;
      if (skip !== "bonus" && f.bonus && !c.bonuses.includes(f.bonus)) return false;
      const q = normalize(f.query.trim());
      return !q || (searchIndex.get(c.id)?.includes(q) ?? false);
    },
    [searchIndex],
  );

  const counts = useMemo(
    () => ({
      path: facetCounts(items, filters, matches, "path", (c) => c.path),
      rarity: facetCounts(items, filters, matches, "rarity", (c) => c.rarity),
      bonus: facetCounts(items, filters, matches, "bonus", (c) => c.bonuses),
    }),
    [items, filters, matches],
  );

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

  const visible = useMemo(
    () => items.filter((c) => matches(c, filters)).sort(SORTERS[filters.sort]),
    [items, filters, matches],
  );

  // Si el cono elegido queda fuera de los filtros, se muestra el primero de la lista.
  const selected = visible.find((c) => c.id === selectedId) ?? visible[0] ?? null;

  const hasFilters = filtersToSearch({ ...filters, sort: DEFAULT_FILTERS.sort }) !== "";
  const resetFilters = () => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
  const resultsRef = useScrollToResults<HTMLDivElement>(filtersToSearch(filters));

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    if (window.matchMedia(MOBILE_QUERY).matches) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setSheetOpen(true);
    }
  }, []);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    returnFocusRef.current?.focus();
  }, []);

  // En móvil el detalle va en una hoja: si se llegó con un cono elegido, se abre sola.
  // El componente se remonta (key) cuando cambia el cono de la URL, así que basta al montar.
  useEffect(() => {
    if (!initialSelectedId) return;
    const frame = requestAnimationFrame(() => {
      if (!window.matchMedia(MOBILE_QUERY).matches) return;
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setSheetOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [initialSelectedId]);

  useEffect(() => {
    if (!sheetOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSheet();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [sheetOpen, closeSheet]);

  return (
    <>
      <SkyOrbits />
      <div className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 md:px-6 md:pt-10 md:pb-[72px]">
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

        <div className="mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)_400px] menu:gap-7">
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

            <div ref={resultsRef} className="scroll-mt-[calc(var(--filter-bar-h,0px)+12px)]">
              <ResultsBar canReset={hasFilters} onReset={resetFilters}>
                {visible.length} {visible.length === 1 ? "cono de luz" : "conos de luz"}
              </ResultsBar>

              {visible.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5 md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] md:gap-x-[18px] md:gap-y-5">
                  {visible.map((cone) => (
                    <li key={cone.id}>
                      <LightConeCard
                        cone={cone}
                        selected={cone.id === selected?.id}
                        onSelect={handleSelect}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="Ningún cono coincide con esos filtros."
                  hint="Quita algún filtro o prueba con otro nombre."
                  onReset={resetFilters}
                />
              )}
            </div>
          </section>

          <aside
            aria-label="Detalle del cono seleccionado"
            className="hidden [--cut:22px] [scrollbar-width:thin] menu:sticky menu:top-5 menu:block menu:max-h-[calc(100vh-40px)] menu:self-start menu:overflow-y-auto"
          >
            {selected && (
              <LightConeDetail
                cone={selected}
                level={level}
                onLevelChange={setLevel}
              />
            )}
          </aside>
        </div>
      </div>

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
          <div className="relative max-h-[90vh] w-[min(560px,100%)] overflow-y-auto overscroll-contain [--cut:18px] motion-safe:animate-[rise_0.26s_cubic-bezier(0.2,0.8,0.2,1)]">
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
