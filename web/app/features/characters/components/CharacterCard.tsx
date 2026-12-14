"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { useImageLoaded } from "../../../core/hooks/useImageLoaded";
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

/** Inclinación máxima de la carta, en grados, cuando el cursor llega a un borde. */
const MAX_TILT = 12;

/** Brillo que sigue al cursor. Sus coordenadas (--mx / --my) las escribe handlePointerMove. */
const GLARE =
  "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(circle_at_var(--mx,50%)_var(--my,50%),rgba(255,255,255,0.22),transparent_55%)]";

export function CharacterCard({ character, priority = false }: CharacterCardProps) {
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];

  // La inclinación NO usa estado de React: se escribe directo en variables CSS
  // (--rx, --ry, --mx, --my) para no volver a renderizar la carta en cada
  // movimiento del mouse. El estado solo guarda si hay hover (para la figura que sale del marco).
  const tiltRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const { loaded, checkCached, onLoad, onError } = useImageLoaded(character.image);

  // Solo reacciona a un mouse real, y respeta "reducir movimiento" del sistema.
  const canAnimate = (e: PointerEvent) =>
    e.pointerType === "mouse" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const handlePointerEnter = (e: PointerEvent) => {
    if (canAnimate(e)) setHovered(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLAnchorElement>) => {
    const tilt = tiltRef.current;
    if (!tilt || !canAnimate(e)) return;
    // Se mide el enlace (que no gira) y no la carta inclinada, para evitar saltos.
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width; // 0 a 1
    const y = (e.clientY - box.top) / box.height; // 0 a 1
    tilt.style.setProperty("--ry", `${(x - 0.5) * 2 * MAX_TILT}deg`);
    tilt.style.setProperty("--rx", `${-(y - 0.5) * 2 * MAX_TILT}deg`);
    tilt.style.setProperty("--mx", `${x * 100}%`);
    tilt.style.setProperty("--my", `${y * 100}%`);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    const tilt = tiltRef.current;
    if (!tilt) return;
    for (const name of ["--rx", "--ry", "--mx", "--my"]) tilt.style.removeProperty(name);
  };

  // La figura original se atenúa mientras el duplicado "sale" del marco.
  // El pop-out espera a que la imagen haya cargado.
  const popOut = hovered && loaded;

  return (
    <Link
      href={`/characters/${character.id}`}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ "--el": element.color } as CSSProperties}
      // Sin overflow-hidden: recortaría la figura que sobresale. hover:z-10 la deja sobre las vecinas del grid.
      className="group relative block rounded-xl outline-none transition duration-200 hover:z-10 hover:-translate-y-0.5 hover:drop-shadow-[0_18px_24px_color-mix(in_srgb,var(--el)_38%,transparent)] focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      {/* La perspectiva va en un contenedor aparte: el filtro (sombra) del enlace aplanaría el 3D. */}
      <span className="block [perspective:900px]">
        <span
          ref={tiltRef}
          className="relative block transform-3d transition-transform duration-500 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] group-hover:duration-100 motion-reduce:transition-none"
        >
          {/* Marco recortado: el contenido de la carta vive acá dentro */}
          <span className="relative flex flex-col overflow-hidden rounded-xl border border-slate-700/70 bg-slate-800 transition-colors group-hover:border-[color-mix(in_srgb,var(--el)_65%,transparent)]">
            <span className="relative block aspect-[3/4]">
              {/* Halo del elemento detrás de la figura (el arte tiene fondo transparente) */}
              <span
                aria-hidden="true"
                className="absolute inset-0 opacity-70 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(75%_55%_at_50%_40%,color-mix(in_srgb,var(--el)_34%,transparent),transparent_72%)]"
              />
              <PathGlyph
                path={character.path}
                className="absolute -right-8 top-8 size-44 text-(--el) opacity-[0.09]"
              />
              {/* Placeholder animado mientras carga la imagen */}
              {!loaded && (
                <span aria-hidden="true" className="skeleton-shimmer absolute inset-0 block" />
              )}
              <Image
                ref={checkCached}
                onLoad={onLoad}
                onError={onError}
                src={character.image}
                alt=""
                fill
                sizes={SIZES}
                priority={priority}
                // Las de prioridad (LCP) no se ocultan: se pintan apenas llegan.
                className={`object-cover object-top transition-opacity duration-300 ${
                  !loaded && !priority ? "opacity-0" : popOut ? "opacity-25" : "opacity-100"
                }`}
              />
              <span aria-hidden="true" className={GLARE} />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 block h-1/2 bg-linear-to-t from-slate-900 via-slate-900/75 to-transparent"
              />

              <span className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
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
              </span>

              <span className="absolute inset-x-0 bottom-0 block px-3 pb-3">
                <h3 className="font-display text-lg leading-tight font-semibold text-slate-50 [text-wrap:balance]">
                  {character.name}
                </h3>
                <span className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-slate-300">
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
                </span>
              </span>
            </span>
            <span aria-hidden="true" className="h-0.5 bg-(--el)" />
          </span>

          {/* Figura que se despega del marco. Va FUERA del marco recortado (overflow-hidden
              aplana el 3D) y se adelanta con translateZ. Solo existe mientras hay hover. */}
          {popOut && (
            <span
              aria-hidden="true"
              className="lc-pop pointer-events-none absolute -inset-x-3 -top-6 block aspect-[3/4] drop-shadow-[0_18px_20px_rgba(0,0,0,0.6)] [transform:translateZ(70px)]"
            >
              {/* La máscara funde la parte inferior para no tapar nombre ni vía */}
              <span className="relative block size-full [mask-image:linear-gradient(#000_55%,transparent_80%)]">
                <Image
                  src={character.image}
                  alt=""
                  fill
                  sizes={SIZES}
                  className="object-cover object-top"
                />
              </span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
