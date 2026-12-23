"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CatalogLayout } from "../../../core/components/CatalogLayout";
import { ElementChips } from "../../../core/components/filters/ElementChips";
import { EmptyState } from "../../../core/components/filters/EmptyState";
import { PageHeader } from "../../../core/components/filters/PageHeader";
import { PathRail } from "../../../core/components/filters/PathRail";
import { ResultsBar } from "../../../core/components/filters/ResultsBar";
import { StickyFilterBar } from "../../../core/components/filters/StickyFilterBar";
import { useScrollToResults } from "../../../core/hooks/useScrollToResults";
import { useSyncFiltersToUrl } from "../../../core/hooks/useUrlFilters";
import { ELEMENT_ORDER, PATH_ORDER, type ElementId, type PathId } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TierListFilters, TierMode, TierModeId } from "../interfaces/tier-list.interface";
import { DEFAULT_FILTERS, filtersToSearch } from "../utils/tier-list.adapter";
import { MODE_META, MODE_ORDER } from "../utils/tier-list.utils";
import { TierGrid } from "./TierGrid";

interface TierListBrowserProps {
  modes: TierMode[];
  initialFilters: TierListFilters;
}

const PANEL_ID = "tier-list-panel";
const tabId = (id: TierModeId) => `tier-list-tab-${id}`;

const TAB =
  `h-11 min-w-0 cursor-pointer truncate rounded-xs border border-line px-2 text-sm text-mute transition-colors hover:border-line-strong hover:text-ivory aria-selected:border-ivory aria-selected:bg-ivory aria-selected:font-semibold aria-selected:text-void sm:text-[15px] ${FOCUS_RING}`;

export function TierListBrowser({ modes, initialFilters }: TierListBrowserProps) {
  const [filters, setFilters] = useState(initialFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const tabRefs = useRef<Partial<Record<TierModeId, HTMLButtonElement | null>>>({});

  useSyncFiltersToUrl(filters, filtersToSearch);
  const resultsRef = useScrollToResults<HTMLDivElement>(filtersToSearch(filters));

  const mode = modes.find((m) => m.id === filters.mode) ?? modes[0];
  const { element, path } = filters;

  // Todos los personajes del modo activo, con el tier ya resuelto por las filas.
  const entries = useMemo(() => mode.rows.flatMap((row) => row.characters), [mode]);
  const hasData = entries.length > 0;

  // Vías y elementos presentes en cualquier modo: no cambian al cambiar de pestaña.
  const availablePaths = useMemo(() => {
    const all = modes.flatMap((m) => m.rows.flatMap((r) => r.characters));
    return PATH_ORDER.filter((id) => all.some((c) => c.path === id));
  }, [modes]);
  const availableElements = useMemo(() => {
    const all = modes.flatMap((m) => m.rows.flatMap((r) => r.characters));
    return ELEMENT_ORDER.filter((id) => all.some((c) => c.element === id));
  }, [modes]);

  const rows = useMemo(
    () =>
      mode.rows.map((row) => ({
        ...row,
        characters: row.characters.filter(
          (c) => (!element || c.element === element) && (!path || c.path === path),
        ),
      })),
    [mode, element, path],
  );
  const visibleCount = useMemo(() => rows.reduce((sum, r) => sum + r.characters.length, 0), [rows]);

  // Conteos de cada faceta con el otro filtro aplicado, sobre el modo activo.
  const pathCount = useMemo(() => {
    const counts = new Map<PathId | "all", number>();
    for (const c of entries) {
      if (element && c.element !== element) continue;
      counts.set(c.path, (counts.get(c.path) ?? 0) + 1);
      counts.set("all", (counts.get("all") ?? 0) + 1);
    }
    return (value: PathId | "all") => counts.get(value) ?? 0;
  }, [entries, element]);
  const elementCount = useMemo(() => {
    const counts = new Map<ElementId | "all", number>();
    for (const c of entries) {
      if (path && c.path !== path) continue;
      counts.set(c.element, (counts.get(c.element) ?? 0) + 1);
      counts.set("all", (counts.get("all") ?? 0) + 1);
    }
    return (value: ElementId | "all") => counts.get(value) ?? 0;
  }, [entries, path]);

  const set = (patch: Partial<TierListFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const resetFilters = () => set({ element: DEFAULT_FILTERS.element, path: DEFAULT_FILTERS.path });
  const activeFilters = (element ? 1 : 0) + (path ? 1 : 0);

  const selectMode = (id: TierModeId, focus = false) => {
    set({ mode: id });
    if (focus) tabRefs.current[id]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = MODE_ORDER.indexOf(filters.mode);
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (index + 1) % MODE_ORDER.length;
        break;
      case "ArrowLeft":
        next = (index - 1 + MODE_ORDER.length) % MODE_ORDER.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = MODE_ORDER.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectMode(MODE_ORDER[next], true);
  };

  return (
    <CatalogLayout
      header={
        <PageHeader
          title="Tier list"
          description="Compara a los personajes de Honkai: Star Rail por modo de juego. Cambia de pestaña y filtra por elemento o vía para ver quién destaca en cada contenido."
        />
      }
      rail={
        <PathRail
          value={path}
          onChange={(value) => set({ path: value })}
          options={availablePaths}
          count={pathCount}
          className="max-menu:hidden"
        />
      }
      filters={
        <StickyFilterBar label="Filtros de la tier list">
          <div role="tablist" aria-label="Modo de juego" className="grid grid-cols-3 gap-1.5">
            {MODE_ORDER.map((id) => {
              const selected = id === filters.mode;
              return (
                <button
                  key={id}
                  ref={(node) => {
                    tabRefs.current[id] = node;
                  }}
                  type="button"
                  role="tab"
                  id={tabId(id)}
                  aria-selected={selected}
                  aria-controls={PANEL_ID}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectMode(id)}
                  onKeyDown={onTabKeyDown}
                  className={TAB}
                >
                  <span className="sm:hidden">{MODE_META[id].short}</span>
                  <span className="max-sm:hidden">{MODE_META[id].label}</span>
                </button>
              );
            })}
          </div>

          <div className="menu:hidden">
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="tier-list-filters"
              onClick={() => setFiltersOpen((open) => !open)}
              className={`h-11 cursor-pointer rounded-xs border px-3 text-sm font-medium transition-colors ${
                activeFilters > 0 || filtersOpen
                  ? "border-brass/70 bg-brass/10 text-brass"
                  : "border-line text-mute hover:border-line-strong hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              Filtros{activeFilters > 0 ? ` · ${activeFilters}` : ""}
            </button>
          </div>

          <div
            id="tier-list-filters"
            className={`${filtersOpen ? "grid" : "hidden"} min-w-0 gap-2.5 menu:grid [&>*]:min-w-0`}
          >
            <PathRail
              value={path}
              onChange={(value) => set({ path: value })}
              options={availablePaths}
              count={pathCount}
              className="menu:hidden"
            />
            <ElementChips
              value={element}
              onChange={(value) => set({ element: value })}
              options={availableElements}
              count={elementCount}
            />
          </div>
        </StickyFilterBar>
      }
      resultsBar={
        <ResultsBar canReset={activeFilters > 0} onReset={resetFilters}>
          {visibleCount} {visibleCount === 1 ? "personaje" : "personajes"}
          {hasData && (mode.patch || mode.updatedLabel) && (
            <span className="mt-0.5 block text-xs text-mute">
              {mode.patch && `Parche ${mode.patch}`}
              {mode.patch && mode.updatedLabel && " · "}
              {mode.updatedLabel && (
                <>
                  Actualizada el <time dateTime={mode.updatedAt ?? undefined}>{mode.updatedLabel}</time>
                </>
              )}
            </span>
          )}
        </ResultsBar>
      }
      resultsRef={resultsRef}
    >
      {!hasData ? (
        <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(mode.id)} tabIndex={-1}>
          <EmptyState
            title="Todavía no hay tier list para este modo."
            hint="Vuelve pronto o mira otro modo."
          />
        </div>
      ) : visibleCount === 0 ? (
        <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(mode.id)} tabIndex={-1}>
          <EmptyState
            title="Ningún personaje coincide con esos filtros."
            hint="Quita algún filtro o prueba con otro modo."
            onReset={resetFilters}
          />
        </div>
      ) : (
        <TierGrid rows={rows} id={PANEL_ID} labelledBy={tabId(mode.id)} />
      )}
    </CatalogLayout>
  );
}
