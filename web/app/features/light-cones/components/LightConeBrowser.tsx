"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type {
  BonusTag,
  LightCone,
  LightConeCatalog,
  PathId,
  Superimposition,
} from "../interfaces/light-cone.interface";
import {
  BONUS_LABEL,
  BONUS_ORDER,
  FOCUS_RING,
  PATHS,
  PATH_ORDER,
  RARITY_STYLE,
} from "../utils/light-cone.utils";
import { LightConeCard } from "./LightConeCard";
import { LightConeDetail } from "./LightConeDetail";
import { PathGlyph } from "./PathGlyph";
import { Stars } from "./Stars";

type RarityFilter = 0 | 3 | 4 | 5;
type SortKey = "rarity" | "pick" | "name";

const SORT_LABEL: Record<SortKey, string> = {
  rarity: "Rareza",
  pick: "Más usados",
  name: "Nombre",
};

const SORTERS: Record<SortKey, (a: LightCone, b: LightCone) => number> = {
  rarity: (a, b) =>
    b.rarity - a.rarity ||
    (b.pickRate ?? 0) - (a.pickRate ?? 0) ||
    a.name.localeCompare(b.name, "es"),
  pick: (a, b) => (b.pickRate ?? 0) - (a.pickRate ?? 0),
  name: (a, b) => a.name.localeCompare(b.name, "es"),
};

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const MOBILE_QUERY = "(max-width: 1199px)";

/** Botón de filtro. El estado activo se pinta con aria-pressed. */
const CHIP = `inline-flex h-[34px] flex-none cursor-pointer items-center gap-1.5 rounded-xs border border-lc-line px-3 text-[13.5px] text-lc-mute transition-colors hover:border-lc-line-strong hover:text-lc-ivory aria-pressed:border-lc-ivory aria-pressed:bg-lc-ivory aria-pressed:font-semibold aria-pressed:text-lc-void ${FOCUS_RING}`;

/** Fila de chips: en móvil corre en una sola línea deslizable. */
const CHIPS =
  "flex flex-wrap gap-2 max-md:-mr-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:pr-4 max-md:[scrollbar-width:none]";

/** Nodo de vía: píldora en móvil, rombo con tooltip en escritorio. */
const NODE = `group relative inline-flex flex-none cursor-pointer items-center justify-center text-lc-mute menu:size-[52px] max-menu:h-11 max-menu:gap-2.5 max-menu:rounded-full max-menu:border max-menu:border-lc-line max-menu:pr-3.5 max-menu:pl-1.5 max-menu:transition-colors max-menu:hover:border-(--path) max-menu:hover:text-lc-ivory max-menu:data-[active=true]:border-(--path) max-menu:data-[active=true]:bg-[color-mix(in_srgb,var(--path)_16%,transparent)] max-menu:data-[active=true]:text-lc-ivory ${FOCUS_RING}`;

interface LightConeBrowserProps {
  catalog: LightConeCatalog;
}

export function LightConeBrowser({ catalog }: LightConeBrowserProps) {
  const { items, patch } = catalog;

  const [query, setQuery] = useState("");
  const [path, setPath] = useState<PathId | "all">("all");
  const [rarity, setRarity] = useState<RarityFilter>(0);
  const [bonus, setBonus] = useState<BonusTag | "all">("all");
  const [sort, setSort] = useState<SortKey>("rarity");
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
              c.passive.template.replace(/\{\d+\}/g, ""),
              ...c.carriers.map((carrier) => carrier.name),
            ].join(" "),
          ),
        ]),
      ),
    [items],
  );

  const pathCounts = useMemo(() => {
    const counts = new Map<PathId, number>();
    for (const c of items) counts.set(c.path, (counts.get(c.path) ?? 0) + 1);
    return counts;
  }, [items]);

  // "Más usados" solo tiene sentido si algún cono trae la tasa de uso.
  const sortKeys = useMemo(
    () =>
      (Object.keys(SORT_LABEL) as SortKey[]).filter(
        (key) => key !== "pick" || items.some((c) => c.pickRate !== undefined),
      ),
    [items],
  );

  const availableBonuses = useMemo(
    () => BONUS_ORDER.filter((b) => items.some((c) => c.bonuses.includes(b))),
    [items],
  );

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return items
      .filter(
        (c) =>
          (path === "all" || c.path === path) &&
          (rarity === 0 || c.rarity === rarity) &&
          (bonus === "all" || c.bonuses.includes(bonus)) &&
          (!q || searchIndex.get(c.id)?.includes(q)),
      )
      .sort(SORTERS[sort]);
  }, [items, query, path, rarity, bonus, sort, searchIndex]);

  // Si el cono elegido queda fuera de los filtros, se muestra el primero de la lista.
  const selected = visible.find((c) => c.id === selectedId) ?? visible[0] ?? null;

  const hasFilters =
    query !== "" || path !== "all" || rarity !== 0 || bonus !== "all";

  const resetFilters = () => {
    setQuery("");
    setPath("all");
    setRarity(0);
    setBonus("all");
  };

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
      <div className="lc-sky" aria-hidden="true" />
      <div className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 md:px-6 md:pt-10 md:pb-[72px]">
        <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-7 before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-lc-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-lc-brass after:via-lc-line after:via-35% after:to-transparent">
          <div>
            <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
              <h1 className="font-lc-display text-[clamp(2rem,4.4vw,3.1rem)] leading-[1.05] font-semibold tracking-[-0.02em]">
                Conos de luz
              </h1>
              <span className="lc-slant border border-lc-line-strong px-3.5 py-1.5 font-lc-display text-[13px] font-semibold text-lc-brass">
                Parche {patch}
              </span>
            </div>
            <p className="mt-3 max-w-[56ch] text-lc-mute">
              Compara el efecto pasivo y las estadísticas base. La superposición
              que elijas se mantiene al cambiar de cono.
            </p>
          </div>
          <div className="min-w-0 flex-[0_1_380px]">
            <label className="relative block w-full">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                strokeLinecap="round"
                className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 fill-none stroke-lc-mute stroke-[1.8]"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre o efecto"
                aria-label="Buscar conos de luz"
                className={`h-11 w-full rounded-xs border border-lc-line bg-lc-hull/85 pr-3.5 pl-[42px] text-sm text-lc-ivory placeholder:text-lc-mute hover:border-lc-line-strong ${FOCUS_RING}`}
              />
            </label>
          </div>
        </header>

        <div className="mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)_400px] menu:gap-7">
          <nav
            aria-label="Filtrar por vía"
            className="flex gap-2 overflow-x-auto px-0.5 pt-0.5 pb-2 [scrollbar-width:thin] menu:sticky menu:top-5 menu:z-20 menu:flex-col menu:items-center menu:gap-3.5 menu:self-start menu:overflow-visible menu:p-0"
          >
            {[
              { id: "all" as const, label: "Todas", count: items.length, color: "#f3eddc" },
              ...PATH_ORDER.filter((id) => pathCounts.has(id)).map((id) => ({
                id,
                label: PATHS[id].label,
                count: pathCounts.get(id) ?? 0,
                color: PATHS[id].color,
              })),
            ].map((node) => (
              <button
                key={node.id}
                type="button"
                data-active={path === node.id}
                aria-pressed={path === node.id}
                onClick={() => setPath(path === node.id || node.id === "all" ? "all" : node.id)}
                style={{ "--path": node.color } as CSSProperties}
                className={NODE}
              >
                <span className="grid size-8 place-items-center menu:size-[38px] menu:rotate-45 menu:border menu:border-lc-line-strong menu:bg-lc-hull menu:transition menu:group-hover:border-(--path) menu:group-data-[active=true]:border-(--path) menu:group-data-[active=true]:bg-[color-mix(in_srgb,var(--path)_22%,var(--color-lc-hull))] menu:group-data-[active=true]:shadow-[0_0_16px_color-mix(in_srgb,var(--path)_45%,transparent)]">
                  <PathGlyph
                    path={node.id}
                    className="size-5 text-(--path) menu:-rotate-45"
                  />
                </span>
                <span className="text-[13.5px] whitespace-nowrap menu:pointer-events-none menu:absolute menu:top-1/2 menu:left-[calc(100%+6px)] menu:z-10 menu:-translate-x-1 menu:-translate-y-1/2 menu:border menu:border-lc-line-strong menu:bg-lc-hull-2 menu:px-3 menu:py-1.5 menu:text-lc-ivory menu:opacity-0 menu:transition menu:group-hover:translate-x-0 menu:group-hover:opacity-100 menu:group-focus-visible:translate-x-0 menu:group-focus-visible:opacity-100">
                  {node.label}
                  <small className="ml-1 text-xs text-lc-mute">{node.count}</small>
                </span>
              </button>
            ))}
          </nav>

          <section aria-label="Catálogo" className="min-w-0">
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className={CHIPS} role="group" aria-label="Filtrar por rareza">
                  <button
                    type="button"
                    className={CHIP}
                    aria-pressed={rarity === 0}
                    onClick={() => setRarity(0)}
                  >
                    Todas
                  </button>
                  {([5, 4, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={CHIP}
                      aria-pressed={rarity === n}
                      aria-label={`${n} estrellas`}
                      onClick={() => setRarity(rarity === n ? 0 : n)}
                    >
                      {n}
                      <Stars count={1} size={13} className={RARITY_STYLE[n].chip} />
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-[13.5px] text-lc-mute">
                  <span>Ordenar por</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    className={`lc-select-arrow h-[34px] cursor-pointer appearance-none rounded-xs border border-lc-line bg-lc-hull py-0 pr-7 pl-3 text-[13.5px] text-lc-ivory ${FOCUS_RING}`}
                  >
                    {sortKeys.map((key) => (
                      <option key={key} value={key}>
                        {SORT_LABEL[key]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {availableBonuses.length > 0 && (
                <div className={CHIPS} role="group" aria-label="Filtrar por bonificación">
                  {availableBonuses.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={CHIP}
                      aria-pressed={bonus === b}
                      onClick={() => setBonus(bonus === b ? "all" : b)}
                    >
                      {BONUS_LABEL[b]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-[22px] mb-4 flex items-center justify-between gap-3 text-[13.5px] text-lc-mute">
              <p aria-live="polite">
                {visible.length} {visible.length === 1 ? "cono de luz" : "conos de luz"}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className={`cursor-pointer text-lc-brass underline underline-offset-4 ${FOCUS_RING}`}
                >
                  Restablecer filtros
                </button>
              )}
            </div>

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
              <div className="grid justify-items-start gap-2 border border-dashed border-lc-line-strong px-7 py-9 text-lc-mute">
                <p>
                  <strong className="font-semibold text-lc-ivory">
                    Ningún cono coincide con esos filtros.
                  </strong>
                </p>
                <p>Quita algún filtro o prueba con otro nombre.</p>
                <button type="button" className={`${CHIP} mt-2`} onClick={resetFilters}>
                  Restablecer filtros
                </button>
              </div>
            )}
          </section>

          <aside
            aria-label="Detalle del cono seleccionado"
            className="hidden [--lc-cut:22px] [scrollbar-width:thin] menu:sticky menu:top-5 menu:block menu:max-h-[calc(100vh-40px)] menu:self-start menu:overflow-y-auto"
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
            className="absolute inset-0 bg-[#05060f]/80 motion-safe:animate-[lc-fade_0.2s_ease-out]"
          />
          <div className="relative max-h-[90vh] w-[min(560px,100%)] overflow-y-auto overscroll-contain [--lc-cut:18px] motion-safe:animate-[lc-rise_0.26s_cubic-bezier(0.2,0.8,0.2,1)]">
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
