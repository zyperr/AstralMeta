import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { PathGlyph } from "../../light-cones/components/PathGlyph";
import { PATHS } from "../../light-cones/utils/light-cone.utils";
import type { CharacterCardData } from "../interfaces/character.interface";
import { ELEMENTS } from "../utils/character.meta";

interface CharacterCardProps {
  character: CharacterCardData;
  /** Las primeras tarjetas visibles se cargan con prioridad (LCP). */
  priority?: boolean;
}

const SIZES =
  "(min-width: 1280px) 18vw, (min-width: 1024px) 23vw, (min-width: 640px) 31vw, 48vw";

export function CharacterCard({ character, priority = false }: CharacterCardProps) {
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];

  return (
    <Link
      href={`/characters/${character.id}`}
      style={{ "--el": element.color } as CSSProperties}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-700/70 bg-slate-800 outline-none transition-[border-color,box-shadow,translate] duration-200 hover:border-[color-mix(in_srgb,var(--el)_65%,transparent)] hover:shadow-[0_12px_32px_-12px_color-mix(in_srgb,var(--el)_55%,transparent)] focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-safe:hover:-translate-y-0.5"
    >
      <div className="relative aspect-[3/4]">
        {/* Halo del elemento detrás de la figura (el arte tiene fondo transparente) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-70 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(75%_55%_at_50%_40%,color-mix(in_srgb,var(--el)_34%,transparent),transparent_72%)]"
        />
        <PathGlyph
          path={character.path}
          className="absolute -right-8 top-8 size-44 text-(--el) opacity-[0.09]"
        />
        <Image
          src={character.image}
          alt=""
          fill
          sizes={SIZES}
          priority={priority}
          className="object-cover object-top transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-slate-900 via-slate-900/75 to-transparent"
        />

        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-slate-900/80 py-1 pr-2.5 pl-2 text-xs font-medium text-slate-100 backdrop-blur-sm">
            <span aria-hidden="true" className="size-2 rounded-full bg-(--el)" />
            {element.label}
          </span>
          <span
            className={`flex-none rounded-full bg-slate-900/80 px-2 py-1 text-xs font-semibold backdrop-blur-sm ${
              character.rarity === 5 ? "text-amber-300" : "text-violet-300"
            }`}
          >
            {character.rarity}★<span className="sr-only"> estrellas</span>
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 px-3 pb-3">
          <h3 className="font-display text-lg leading-tight font-semibold text-slate-50 [text-wrap:balance]">
            {character.name}
          </h3>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-slate-300">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <PathGlyph path={character.path} className="size-4 flex-none" />
              <span className="truncate">{path.label}</span>
            </span>
            {character.energy !== null && (
              <span
                className="flex-none text-slate-400"
                title="Energía necesaria para la definitiva"
              >
                <span className="sr-only">Energía de definitiva: </span>
                <span className="font-mono text-slate-200">{character.energy}</span>
                <span aria-hidden="true"> EN</span>
              </span>
            )}
          </div>
        </div>
      </div>
      <span aria-hidden="true" className="h-0.5 bg-(--el)" />
    </Link>
  );
}
