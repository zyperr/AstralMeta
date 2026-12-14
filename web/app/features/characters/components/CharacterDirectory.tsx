"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { PathGlyph } from "../../light-cones/components/PathGlyph";
import { PATHS } from "../../light-cones/utils/light-cone.utils";
import type {
  CharacterCardData,
  CharacterFilters,
} from "../interfaces/character.interface";
import {
  DEFAULT_FILTERS,
  filtersToSearch,
  normalize,
} from "../utils/character.adapter";
import {
  ELEMENT_ORDER,
  ELEMENTS,
  PATH_ORDER,
  type CharacterRarity,
} from "../utils/character.meta";
import { CharacterCard } from "./CharacterCard";

interface CharacterDirectoryProps {
  characters: CharacterCardData[];
  initialFilters: CharacterFilters;
}

type Facet = "element" | "path" | "rarity";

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

const CHIP =
  "inline-flex h-9 flex-none cursor-pointer items-center gap-2 rounded-full border border-slate-700 px-3.5 text-sm text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 aria-pressed:text-slate-50 data-[empty=true]:opacity-45";
const CHIP_ACTIVE_ACCENT = "aria-pressed:border-sky-400 aria-pressed:bg-sky-400/10";
const CHIP_ACTIVE_ELEMENT =
  "aria-pressed:border-(--el) aria-pressed:bg-[color-mix(in_srgb,var(--el)_14%,transparent)]";

function Count({ n }: { n: number }) {
  return <span className="font-mono text-xs text-slate-400">{n}</span>;
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4"
    >
      <span className="w-20 flex-none text-sm text-slate-400 sm:leading-9">{label}</span>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {children}
      </div>
    </div>
  );
}

export function CharacterDirectory({ characters, initialFilters }: CharacterDirectoryProps) {
  const [filters, setFilters] = useState<CharacterFilters>(initialFilters);
  const set = (patch: Partial<CharacterFilters>) => setFilters((f) => ({ ...f, ...patch }));

  // La URL refleja los filtros para poder compartir o volver a una búsqueda, sin recargar.
  useEffect(() => {
    const search = filtersToSearch(filters);
    if (search !== window.location.search) {
      window.history.replaceState(null, "", `${window.location.pathname}${search}`);
    }
  }, [filters]);

  const visible = useMemo(() => {
    const list = characters.filter((c) => matches(c, filters));
    return list.sort((a, b) =>
      filters.sort === "name"
        ? a.name.localeCompare(b.name, "es")
        : b.rarity - a.rarity || a.name.localeCompare(b.name, "es"),
    );
  }, [characters, filters]);

  const counts = useMemo(() => {
    const by = <K extends string>(facet: Facet, key: (c: CharacterCardData) => K) => {
      const m = new Map<K | "all", number>();
      for (const c of characters) {
        if (!matches(c, filters, facet)) continue;
        m.set(key(c), (m.get(key(c)) ?? 0) + 1);
        m.set("all", (m.get("all") ?? 0) + 1);
      }
      return (k: K | "all") => m.get(k) ?? 0;
    };
    return {
      element: by("element", (c) => c.element),
      path: by("path", (c) => c.path),
      rarity: by("rarity", (c) => String(c.rarity) as `${CharacterRarity}`),
    };
  }, [characters, filters]);

  const hasFilters =
    filtersToSearch({ ...filters, sort: DEFAULT_FILTERS.sort }) !== "";
  const clear = () => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });

  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pt-10 pb-20 sm:px-6 lg:px-10 lg:pt-14">
      <header className="max-w-3xl">
        <h1 className="font-display text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          Directorio de personajes
        </h1>
        <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-slate-300">
          Los {characters.length} personajes de Honkai: Star Rail. Filtrá por elemento, vía o
          rareza y abrí cualquiera para ver sus estadísticas y habilidades.
        </p>
      </header>

      <section aria-label="Filtros" className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1 sm:max-w-md">
            <span className="sr-only">Buscar personaje</span>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Buscar por nombre, elemento o vía"
              className="h-11 w-full rounded-lg border border-slate-700 bg-slate-800 pr-3 pl-10 text-[15px] text-slate-50 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-400 sm:ml-auto">
            Ordenar por
            <select
              value={filters.sort}
              onChange={(e) => set({ sort: e.target.value as CharacterFilters["sort"] })}
              className="h-11 cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 text-[15px] text-slate-50 focus:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40"
            >
              <option value="rarity">Rareza</option>
              <option value="name">Nombre (A–Z)</option>
            </select>
          </label>
        </div>

        <FilterRow label="Elemento">
          <button
            type="button"
            aria-pressed={filters.element === null}
            onClick={() => set({ element: null })}
            className={`${CHIP} ${CHIP_ACTIVE_ACCENT}`}
          >
            Todos <Count n={counts.element("all")} />
          </button>
          {ELEMENT_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filters.element === id}
              data-empty={counts.element(id) === 0}
              onClick={() => set({ element: filters.element === id ? null : id })}
              style={{ "--el": ELEMENTS[id].color } as CSSProperties}
              className={`${CHIP} ${CHIP_ACTIVE_ELEMENT}`}
            >
              <span aria-hidden="true" className="size-2.5 rounded-full bg-(--el)" />
              {ELEMENTS[id].label} <Count n={counts.element(id)} />
            </button>
          ))}
        </FilterRow>

        <FilterRow label="Vía">
          <button
            type="button"
            aria-pressed={filters.path === null}
            onClick={() => set({ path: null })}
            className={`${CHIP} ${CHIP_ACTIVE_ACCENT}`}
          >
            Todas <Count n={counts.path("all")} />
          </button>
          {PATH_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filters.path === id}
              data-empty={counts.path(id) === 0}
              onClick={() => set({ path: filters.path === id ? null : id })}
              className={`${CHIP} ${CHIP_ACTIVE_ACCENT}`}
            >
              <PathGlyph path={id} className="size-4" />
              {PATHS[id].label} <Count n={counts.path(id)} />
            </button>
          ))}
        </FilterRow>

        <FilterRow label="Rareza">
          <button
            type="button"
            aria-pressed={filters.rarity === null}
            onClick={() => set({ rarity: null })}
            className={`${CHIP} ${CHIP_ACTIVE_ACCENT}`}
          >
            Todas <Count n={counts.rarity("all")} />
          </button>
          {([5, 4] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={filters.rarity === r}
              data-empty={counts.rarity(String(r) as `${CharacterRarity}`) === 0}
              onClick={() => set({ rarity: filters.rarity === r ? null : r })}
              className={`${CHIP} ${CHIP_ACTIVE_ACCENT}`}
            >
              <span className={r === 5 ? "text-amber-300" : "text-violet-300"}>{r}★</span>
              <Count n={counts.rarity(String(r) as `${CharacterRarity}`)} />
            </button>
          ))}
        </FilterRow>
      </section>

      <section aria-labelledby="resultados" className="mt-8">
        <div className="mb-4 flex items-center justify-between gap-4 border-t border-slate-800 pt-4">
          <h2 id="resultados" className="text-sm text-slate-400" aria-live="polite">
            {visible.length === characters.length
              ? `${characters.length} personajes`
              : `${visible.length} de ${characters.length} personajes`}
          </h2>
          {hasFilters && (
            <button
              type="button"
              onClick={clear}
              className="cursor-pointer rounded text-sm text-sky-400 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              Quitar filtros
            </button>
          )}
        </div>

        {visible.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((c, i) => (
              <li key={c.id}>
                <CharacterCard character={c} priority={i < 5} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 px-6 py-16 text-center">
            <p className="font-display text-lg font-semibold text-slate-50">
              Ningún personaje coincide con esos filtros
            </p>
            <p className="mt-2 text-slate-400">Probá con otra búsqueda o quitá algún filtro.</p>
            <button
              type="button"
              onClick={clear}
              className="mt-5 h-10 cursor-pointer rounded-lg bg-sky-400 px-4 text-sm font-semibold text-slate-900 hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              Quitar filtros
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
