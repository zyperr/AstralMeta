"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { Stars } from "../../../core/components/Stars";
import {
  ELEMENTS,
  PATHS,
  RARITY_STYLE,
} from "../../../core/utils/game.meta";
import {
  MATERIAL_GROUP_LABEL,
  MATERIAL_RARITY_TEXT,
} from "../../../core/utils/material.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { SearchEntry, SearchHit } from "../interfaces/search.interface";
import { searchEntries, suggestions } from "../utils/search.ranking";
import { useSearch } from "./SearchContext";

const LISTBOX_ID = "search-listbox";
const optionId = (hit: SearchHit) => `search-option-${hit.entry.kind}-${hit.entry.id}`;

const EYEBROW =
  "px-4 pt-3 pb-1.5 font-display text-[11px] font-semibold tracking-[0.14em] text-mute uppercase";

const KBD =
  "rounded-xs border border-line px-1.5 py-0.5 font-mono text-[11px] leading-none text-mute";

/** Parte el nombre según los rangos de la coincidencia y resalta cada tramo. */
function highlight(name: string, ranges: SearchHit["ranges"]): ReactNode {
  if (ranges.length === 0) return name;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (start < cursor || end <= start) continue;
    if (start > cursor) parts.push(name.slice(cursor, start));
    parts.push(
      <mark key={start} className="bg-transparent text-brass">
        {name.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < name.length) parts.push(name.slice(cursor));
  return parts;
}

function EntryIcon({ entry }: { entry: SearchEntry }) {
  const [failed, setFailed] = useState(false);

  if (entry.kind === "material") {
    if (!entry.icon || failed) {
      return (
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-hull-2 text-mute"
        >
          <svg
            viewBox="0 0 24 24"
            strokeLinejoin="round"
            className="size-5 fill-none stroke-current stroke-[1.6]"
          >
            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
            <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
          </svg>
        </span>
      );
    }
    return (
      <Image
        src={entry.icon}
        alt=""
        width={40}
        height={40}
        sizes="40px"
        onError={() => setFailed(true)}
        className="size-10 shrink-0 rounded-xs bg-hull-2 object-contain"
      />
    );
  }

  const shape =
    entry.kind === "character" ? "rounded-full" : "chamfer [--cut:8px]";

  if (!entry.icon || failed) {
    return (
      <span
        aria-hidden="true"
        className={`flex size-10 shrink-0 items-center justify-center bg-hull-2 ${shape}`}
        style={{ color: PATHS[entry.path].color }}
      >
        <PathGlyph path={entry.path} className="size-5" />
      </span>
    );
  }

  return (
    <Image
      src={entry.icon}
      alt=""
      width={40}
      height={40}
      sizes="40px"
      onError={() => setFailed(true)}
      className={`size-10 shrink-0 bg-hull-2 object-cover ${shape}`}
    />
  );
}

/** Línea de meta bajo el nombre: rareza más vía y elemento, o rareza y categoría en los materiales. */
function EntryMeta({ entry }: { entry: SearchEntry }) {
  if (entry.kind === "material") {
    return (
      <>
        <span className="inline-flex items-center gap-1.5">
          <Stars
            count={entry.rarity}
            size={11}
            decorative
            className={MATERIAL_RARITY_TEXT[entry.rarity]}
          />
          <span className="sr-only">{entry.rarity} estrellas</span>
        </span>
        <span>{MATERIAL_GROUP_LABEL[entry.group]}</span>
      </>
    );
  }

  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <Stars
          count={entry.rarity}
          size={11}
          decorative
          className={RARITY_STYLE[entry.rarity].star}
        />
        <span className="sr-only">{entry.rarity} estrellas</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="inline-flex"
          style={{ color: PATHS[entry.path].color }}
        >
          <PathGlyph path={entry.path} className="size-3.5" />
        </span>
        {PATHS[entry.path].label}
      </span>
      {entry.kind === "character" && (
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ background: ELEMENTS[entry.element].color }}
          />
          {ELEMENTS[entry.element].label}
        </span>
      )}
    </>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="px-2 py-2">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2">
          <span className="skeleton-shimmer size-10 shrink-0 rounded-xs bg-hull-2" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="skeleton-shimmer h-3.5 w-1/2 rounded-xs bg-hull-2" />
            <span className="skeleton-shimmer h-3 w-1/3 rounded-xs bg-hull-2" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function SearchDialog() {
  const { isOpen } = useSearch();
  return isOpen ? <SearchPanel /> : null;
}

/** Solo existe mientras el buscador está abierto: al cerrarse, la consulta y la selección se descartan. */
function SearchPanel() {
  const { close, entries, status, retry } = useSearch();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  // Elemento con foco antes de abrir, para devolvérselo al cerrar.
  const [opener] = useState<Element | null>(() => document.activeElement);

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasQuery = query.trim() !== "";
  const groups = useMemo(
    () =>
      hasQuery
        ? searchEntries(entries, query, 6)
        : suggestions(entries, 5),
    [entries, query, hasQuery],
  );
  const flat = useMemo(
    () => [...groups.characters, ...groups.lightCones, ...groups.materials],
    [groups],
  );

  const ready = status === "ready";
  const activeHit = flat.length > 0 ? flat[Math.min(activeIndex, flat.length - 1)] : null;
  const activeId = activeHit ? optionId(activeHit) : undefined;

  // Foco en el campo al abrir; al cerrar, de vuelta a quien lo tenía.
  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [opener]);

  // Bloquea el scroll de la página mientras el buscador está abierto.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Mantiene visible la opción activa al moverse con el teclado.
  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeId]);

  const go = (hit: SearchHit) => {
    close();
    router.push(hit.entry.href);
  };

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      const current = Math.min(activeIndex, flat.length - 1);
      setActiveIndex((current + step + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      if (activeHit && !e.nativeEvent.isComposing) {
        e.preventDefault();
        go(activeHit);
      }
    }
  };

  // Escape y Tab se manejan en el panel para que valgan con el foco en cualquier control.
  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
      "input, button:not([disabled])",
    );
    if (!focusables || focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (e.shiftKey && current === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first.focus();
    }
  };

  let statusContent: ReactNode = null;
  if (status === "error") {
    statusContent = (
      <div className="flex flex-col items-start gap-3 px-4 py-8 sm:items-center sm:text-center">
        <p className="font-display text-base font-semibold text-ivory">
          No pudimos cargar el buscador.
        </p>
        <button
          type="button"
          onClick={retry}
          className={`h-9 rounded-xs border border-line-strong px-4 text-sm font-semibold text-brass hover:bg-hull-2 ${FOCUS_RING}`}
        >
          Reintentar
        </button>
      </div>
    );
  } else if (!ready) {
    statusContent = (
      <>
        <Skeleton />
        <p className="sr-only">Cargando el índice de búsqueda</p>
      </>
    );
  } else if (flat.length === 0) {
    statusContent = (
      <div className="px-4 py-8 sm:text-center">
        <p className="font-display text-base font-semibold break-words text-ivory">
          No encontramos nada para «{query.trim()}»
        </p>
        <p className="mt-1.5 text-sm text-mute">
          Prueba con otro nombre o revisa la ortografía.
        </p>
      </div>
    );
  } else {
    statusContent = (
      <p className="sr-only">
        {flat.length} {hasQuery ? (flat.length === 1 ? "resultado" : "resultados") : flat.length === 1 ? "sugerencia" : "sugerencias"}
      </p>
    );
  }

  const renderGroup = (
    id: string,
    label: string,
    hits: SearchHit[],
    offset: number,
  ) =>
    hits.length > 0 && (
      <li role="group" aria-labelledby={id}>
        <div id={id} className={EYEBROW}>
          {label}
        </div>
        <ul role="presentation" className="px-2">
          {hits.map((hit, i) => {
            const index = offset + i;
            const active = hit === activeHit;
            const { entry } = hit;
            return (
              <li
                key={optionId(hit)}
                id={optionId(hit)}
                role="option"
                aria-selected={active}
                onPointerMove={() => {
                  if (!active) setActiveIndex(index);
                }}
                className="relative rounded-xs before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-brass before:opacity-0 aria-selected:bg-hull-2 aria-selected:before:opacity-100"
              >
                <Link
                  href={entry.href}
                  tabIndex={-1}
                  onClick={close}
                  className="flex items-center gap-3 px-3 py-2"
                >
                  <EntryIcon entry={entry} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-body font-semibold text-ivory">
                      {highlight(entry.name, hit.ranges)}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-mute">
                      <EntryMeta entry={entry} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </li>
    );

  const showList = ready && flat.length > 0;
  const charactersLabel = hasQuery ? "Personajes" : "Personajes 5★";
  const conesLabel = hasQuery ? "Conos de luz" : "Conos de luz 5★";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscador global"
      className="fixed inset-0 z-[60] flex items-start justify-center p-4 md:pt-[12vh]"
    >
      <div
        aria-hidden="true"
        onClick={close}
        className="absolute inset-0 bg-[#05060f]/80 motion-safe:animate-[fade_0.2s_ease-out]"
      />
      <div
        ref={panelRef}
        onKeyDown={onPanelKeyDown}
        className="chamfer relative flex max-h-[calc(100dvh-2rem)] w-[min(640px,100%)] flex-col bg-line-strong p-px [--cut:18px] md:max-h-[76vh] motion-safe:animate-[rise_0.26s_cubic-bezier(0.2,0.8,0.2,1)]"
      >
        <div className="chamfer flex min-h-0 flex-1 flex-col bg-hull [--cut:17.4px]">
          <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4 focus-within:border-brass">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              strokeLinecap="round"
              className="size-5 shrink-0 fill-none stroke-mute stroke-[1.8]"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={showList}
              aria-controls={showList ? LISTBOX_ID : undefined}
              aria-autocomplete="list"
              aria-activedescendant={showList ? activeId : undefined}
              aria-label="Buscar personajes, conos de luz y materiales"
              autoComplete="off"
              spellCheck={false}
              placeholder="Busca personajes, conos de luz o materiales"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onInputKeyDown}
              className="h-full min-w-0 flex-1 bg-transparent text-base text-ivory caret-brass outline-none placeholder:text-mute"
            />
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar buscador"
              className={`flex h-8 shrink-0 items-center justify-center rounded-xs border border-line px-2 text-mute hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
            >
              <span aria-hidden="true" className="hidden font-mono text-[11px] sm:inline">
                Esc
              </span>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                strokeLinecap="round"
                className="size-4 fill-none stroke-current stroke-2 sm:hidden"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 [scrollbar-width:thin]">
            <div aria-live="polite">{statusContent}</div>
            {showList && (
              <ul role="listbox" id={LISTBOX_ID} aria-label="Resultados">
                {renderGroup("search-group-characters", charactersLabel, groups.characters, 0)}
                {renderGroup(
                  "search-group-light-cones",
                  conesLabel,
                  groups.lightCones,
                  groups.characters.length,
                )}
                {renderGroup(
                  "search-group-materials",
                  "Materiales",
                  groups.materials,
                  groups.characters.length + groups.lightCones.length,
                )}
              </ul>
            )}
          </div>

          <div className="hidden shrink-0 items-center gap-5 border-t border-line px-4 py-2.5 text-xs text-mute sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <kbd className={KBD}>↑</kbd>
              <kbd className={KBD}>↓</kbd>
              para moverte
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className={KBD}>Enter</kbd>
              para abrir
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className={KBD}>Esc</kbd>
              para cerrar
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
