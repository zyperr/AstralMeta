"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { useModalBehavior } from "../../../core/hooks/useModalBehavior";
import { normalize } from "../../../core/utils/facets";
import {
  ELEMENT_ORDER,
  ELEMENTS,
  PATHS,
  RARITY_STYLE,
  type ElementId,
} from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CalculatorCharacter } from "../interfaces/calculator.interface";

interface CharacterPickerDialogProps {
  open: boolean;
  characters: CalculatorCharacter[];
  selectedIds: readonly number[];
  loadingId: number | null;
  onSelect: (character: CalculatorCharacter) => void;
  onClose: () => void;
}

export function CharacterPickerDialog({
  open,
  characters,
  selectedIds,
  loadingId,
  onSelect,
  onClose,
}: CharacterPickerDialogProps) {
  const [query, setQuery] = useState("");
  const [elementFilter, setElementFilter] = useState<ElementId | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useModalBehavior({
    open,
    onClose,
    initialFocusRef: inputRef,
    containerRef,
    trapFocus: true,
    focusableSelector: "input, button:not([disabled])",
  });

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return characters.filter((character) => {
      if (elementFilter && character.element !== elementFilter) return false;
      if (!q) return true;
      return (
        normalize(character.name).includes(q) ||
        normalize(ELEMENTS[character.element].label).includes(q) ||
        normalize(PATHS[character.path].label).includes(q)
      );
    });
  }, [characters, elementFilter, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-void/80 px-4 pt-12 pb-6 backdrop-blur-xs sm:pt-16"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
        className="relative flex max-h-[82vh] w-full max-w-3xl flex-col p-px"
      >
        <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
        <div className="chamfer relative flex max-h-[82vh] flex-col bg-hull p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 id="picker-title" className="font-display text-xl font-semibold text-ivory">
                Añadir personajes al equipo
              </h2>
              <span className="font-mono text-xs text-brass">
                {selectedIds.length}/4 en equipo
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`h-9 rounded-xs border border-brass/70 bg-brass/10 px-3 text-xs font-medium text-brass transition-colors hover:bg-brass/20 ${FOCUS_RING}`}
              >
                Listo
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar selector"
                className={`flex size-9 items-center justify-center rounded-xs border border-line text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Busca por nombre, elemento o vía…"
              aria-label="Buscar personaje"
              className={`h-11 w-full rounded-xs border border-line bg-void px-3.5 text-sm text-ivory placeholder:text-mute ${FOCUS_RING}`}
            />

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por elemento">
              <button
                type="button"
                onClick={() => setElementFilter(null)}
                aria-pressed={elementFilter === null}
                className={`h-8 rounded-xs border px-2.5 text-xs font-medium transition-colors ${
                  elementFilter === null
                    ? "border-brass bg-hull-2 text-ivory"
                    : "border-line bg-void/60 text-mute hover:border-line-strong hover:text-ivory"
                } ${FOCUS_RING}`}
              >
                Todos
              </button>
              {ELEMENT_ORDER.map((elId) => {
                const el = ELEMENTS[elId];
                const active = elementFilter === elId;
                return (
                  <button
                    key={elId}
                    type="button"
                    onClick={() => setElementFilter(active ? null : elId)}
                    aria-pressed={active}
                    style={{ color: active ? el.text : undefined }}
                    className={`h-8 rounded-xs border px-2.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-brass bg-hull-2"
                        : "border-line bg-void/60 text-mute hover:border-line-strong hover:text-ivory"
                    } ${FOCUS_RING}`}
                  >
                    {el.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <p className="border border-dashed border-line px-4 py-8 text-center text-sm text-mute">
                Ningún personaje coincide con tu búsqueda.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {filtered.map((character) => {
                  const selected = selectedIds.includes(character.id);
                  const loading = loadingId === character.id;
                  const element = ELEMENTS[character.element];
                  const path = PATHS[character.path];
                  const rarityStyle = RARITY_STYLE[character.rarity];

                  return (
                    <li key={character.id}>
                      <button
                        type="button"
                        disabled={selected || loadingId !== null || selectedIds.length >= 4}
                        onClick={() => onSelect(character)}
                        className={`group flex w-full items-center gap-3 rounded-xs border p-2.5 text-left transition-colors ${
                          selected
                            ? "cursor-not-allowed border-line/50 bg-void/40 opacity-55"
                            : "cursor-pointer border-line bg-void/70 hover:border-brass/70 hover:bg-hull-2"
                        } ${FOCUS_RING}`}
                      >
                        <div
                          className={`relative size-11 shrink-0 overflow-hidden rounded-xs border border-line bg-gradient-to-t ${rarityStyle.strip} to-transparent`}
                        >
                          <Image
                            src={character.icon}
                            alt=""
                            width={44}
                            height={44}
                            sizes="44px"
                            className="size-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate font-body text-sm font-semibold text-ivory">
                              {character.name}
                            </span>
                            <span className={`shrink-0 font-mono text-xs ${rarityStyle.chip}`}>
                              ★{character.rarity}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2.5 text-xs text-mute">
                            <span style={{ color: element.text }}>{element.label}</span>
                            <span className="inline-flex items-center gap-1">
                              <PathGlyph path={character.path} className="size-3 shrink-0" />
                              {path.label}
                            </span>
                          </div>
                        </div>
                        {selected ? (
                          <span className="shrink-0 rounded-xs border border-line px-2 py-1 font-mono text-[11px] text-mute">
                            En equipo
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-xs border border-brass/60 bg-brass/10 px-2.5 py-1 font-mono text-xs font-medium text-brass transition-colors group-hover:border-brass group-hover:bg-brass/20">
                            {loading ? "Cargando…" : "+ Añadir"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
