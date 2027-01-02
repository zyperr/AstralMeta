"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { InfoIcon } from "../../../core/components/StatusIcons";
import { Stars } from "../../../core/components/Stars";
import { FOCUS_RING } from "../../../core/utils/ui";
import { ROUTES } from "../../../core/utils/routes";
import type { PlayerCharacter } from "../interfaces/player-character.interface";
import { displayName, levelLine } from "../utils/player-character.utils";
import { CatalogImage } from "./CatalogImage";
import { ChamferFrame } from "./ChamferFrame";
import { MoreIcon, TrashIcon } from "./GameIcons";
import { SourceTag } from "./SourceTag";

interface CharacterCardProps {
  character: PlayerCharacter;
  /** Ya no vino en la última sincronización (R11). */
  gone: boolean;
  onRemove: (character: PlayerCharacter, opener: HTMLElement | null) => void;
}

/**
 * Tarjeta de la lista (L19): ícono de 72 px, nombre, nivel, Eidolón, cono, estrellas y origen. Sin las
 * reliquias: se ven al abrir el personaje. El menú "…" queda fuera del enlace para no anidar controles.
 */
export function CharacterCard({ character, gone, onRemove }: CharacterCardProps) {
  const { title, subtitle } = displayName(character);
  const cone = character.lightCone;
  const meta = [
    levelLine(character),
    cone ? (cone.name ?? `Cono ${cone.id}`) : "sin cono",
  ].join(" · ");

  return (
    <li id={`personaje-${character.id}`} className="relative min-w-0 scroll-mt-24 has-[[aria-expanded=true]]:z-20">
      <ChamferFrame interactive className="h-full">
        <Link
          href={ROUTES.misPersonaje(character.id)}
          className={`relative flex h-full items-center gap-3.5 p-3 pr-[4.5rem] ${FOCUS_RING}`}
        >
          <CatalogImage src={character.icon} size={72} />
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <h3 className="font-display text-base leading-tight font-semibold break-words">{title}</h3>
            <span className="text-[13px] leading-snug break-words text-mute">
              {subtitle ? `${subtitle} · ${meta}` : meta}
            </span>
            {character.rarity !== null && (
              <Stars count={character.rarity} size={13} className="text-gold" />
            )}
            <SourceTag source={character.source} updatedAt={character.updatedAt} />
            {gone && (
              <span className="flex items-start gap-1.5 text-[13px] leading-snug font-medium text-soft">
                <InfoIcon className="mt-0.5 size-3.5 text-brass" />
                Ya no aparece en tu vitrina del juego
              </span>
            )}
          </span>
        </Link>
      </ChamferFrame>
      <CharacterMenu name={title} onRemove={(opener) => onRemove(character, opener)} />
    </li>
  );
}

function CharacterMenu({ name, onRemove }: { name: string; onRemove: (opener: HTMLElement | null) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    itemRef.current?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="absolute top-1.5 right-1.5"
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          buttonRef.current?.focus();
        }
        if (event.key === "Tab") setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        aria-label={`Más acciones de ${name}`}
        onClick={() => setOpen((value) => !value)}
        className={`grid size-12 place-items-center rounded-xs border border-line-strong bg-void/85 text-soft transition-colors hover:border-brass hover:text-brass ${FOCUS_RING}`}
      >
        <MoreIcon />
      </button>
      {open && (
        <div
          id={`${id}-menu`}
          role="menu"
          aria-label={`Acciones de ${name}`}
          className="absolute top-full right-0 z-30 mt-1 w-60 border border-line-strong bg-hull-2 p-1.5"
        >
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemove(buttonRef.current);
            }}
            className={`flex min-h-12 w-full items-center gap-2.5 px-3 text-left text-sm text-ivory hover:bg-void/60 hover:text-brass ${FOCUS_RING}`}
          >
            <TrashIcon className="size-4" />
            Quitar de Mis personajes
          </button>
        </div>
      )}
    </div>
  );
}

