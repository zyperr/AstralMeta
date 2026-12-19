"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent, Ref } from "react";
import { useImageLoaded } from "../../../core/hooks/useImageLoaded";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { Stars } from "../../../core/components/Stars";
import { ELEMENTS, PATHS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CharacterCardData } from "../interfaces/character.interface";

interface CharacterCardProps {
  character: CharacterCardData;
  /** Las primeras tarjetas visibles se cargan con prioridad (LCP). */
  priority?: boolean;
}

const SIZES = "(min-width: 1200px) 220px, (min-width: 768px) 30vw, 48vw";

/** Inclinación máxima de la carta, en grados, cuando el cursor llega a un borde. */
const MAX_TILT = 12;

/** Brillo que sigue al cursor. Sus coordenadas (--mx / --my) las escribe handlePointerMove. */
const GLARE =
  "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(circle_at_var(--mx,50%)_var(--my,50%),rgba(255,255,255,0.22),transparent_55%)]";

/**
 * Corte diagonal de los Trazacaminos (US-19): la versión masculina queda a la izquierda y la
 * femenina a la derecha. La línea va de (CUT_TOP% arriba) a (CUT_BOTTOM% abajo), en porcentajes del marco.
 */
const CUT_TOP = 60;
const CUT_BOTTOM = 40;
const MALE_CLIP = `polygon(0 0, ${CUT_TOP}% 0, ${CUT_BOTTOM}% 100%, 0 100%)`;
const FEMALE_CLIP = `polygon(${CUT_TOP}% 0, 100% 0, 100% 100%, ${CUT_BOTTOM}% 100%)`;

/** Manejadores de carga de una imagen (los entrega useImageLoaded). */
interface ImageHandlers {
  checkCached?: Ref<HTMLImageElement>;
  onLoad?: () => void;
  onError?: () => void;
}

interface CardArtProps {
  /** Arte principal (en los Trazacaminos, el masculino). */
  src: string;
  /** Arte femenino: si existe, el marco se parte en diagonal. */
  altSrc: string | null;
  /** Texto alternativo; la carta partida usa uno que menciona las dos versiones. */
  alt?: string;
  className: string;
  priority?: boolean;
  main?: ImageHandlers;
  altHandlers?: ImageHandlers;
}

/** Línea de latón del corte. Grosor fijo en píxeles para que no se pixele ni desaparezca en móvil. */
function SplitLine({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-0 size-full drop-shadow-[0_0_3px_var(--color-brass)] transition-opacity duration-300 ${className}`}
    >
      <line
        x1={CUT_TOP}
        y1="0"
        x2={CUT_BOTTOM}
        y2="100"
        className="stroke-brass"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Pinta el arte de la carta: una sola imagen, o dos recortadas en diagonal más la línea de latón
 * cuando hay versión alternativa. Sin `altSrc` el resultado es el mismo DOM de siempre.
 */
function CardArt({
  src,
  altSrc,
  alt = "",
  className,
  priority,
  main,
  altHandlers,
  lineClassName,
}: CardArtProps & { lineClassName?: string }) {
  if (!altSrc) {
    return (
      <Image
        ref={main?.checkCached}
        onLoad={main?.onLoad}
        onError={main?.onError}
        src={src}
        alt={alt}
        fill
        sizes={SIZES}
        priority={priority}
        className={className}
      />
    );
  }
  return (
    <>
      <Image
        ref={main?.checkCached}
        onLoad={main?.onLoad}
        onError={main?.onError}
        src={src}
        alt={alt}
        fill
        sizes={SIZES}
        priority={priority}
        style={{ clipPath: MALE_CLIP }}
        className={className}
      />
      <Image
        ref={altHandlers?.checkCached}
        onLoad={altHandlers?.onLoad}
        onError={altHandlers?.onError}
        src={altSrc}
        alt=""
        fill
        sizes={SIZES}
        priority={priority}
        style={{ clipPath: FEMALE_CLIP }}
        className={className}
      />
      <SplitLine className={lineClassName} />
    </>
  );
}

export function CharacterCard({ character, priority = false }: CharacterCardProps) {
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const rarity = RARITY_STYLE[character.rarity];

  // La inclinación NO usa estado de React: se escribe directo en variables CSS
  // (--rx, --ry, --mx, --my) para no volver a renderizar la carta en cada
  // movimiento del mouse. El estado solo guarda si hay hover (para la figura que sale del marco).
  const tiltRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const altImage = character.altImages?.image ?? null;
  const { loaded: mainLoaded, checkCached, onLoad, onError } = useImageLoaded(character.image);
  // Los hooks se llaman siempre; en una carta normal el segundo recibe undefined y no se usa.
  const {
    loaded: altLoaded,
    checkCached: altCheckCached,
    onLoad: altOnLoad,
    onError: altOnError,
  } = useImageLoaded(altImage ?? undefined);
  // La carta partida espera a las dos imágenes antes de quitar el placeholder.
  const loaded = mainLoaded && (altImage === null || altLoaded);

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
      href={ROUTES.character(character.id)}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ "--el": element.color, "--path": path.color } as CSSProperties}
      // Sin overflow-hidden: recortaría la figura que sobresale. hover:z-10 la deja sobre las vecinas del grid.
      // Sin aria-label: el nombre, el elemento, la rareza (Stars) y la vía se anuncian desde el texto visible.
      className={`group relative block w-full transition duration-200 hover:z-10 hover:-translate-y-[3px] hover:drop-shadow-[0_18px_24px_color-mix(in_srgb,var(--el)_38%,transparent)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${FOCUS_RING}`}
    >
      {/* La perspectiva va en un contenedor aparte: el filtro (sombra) del enlace aplanaría el 3D. */}
      <span className="block [perspective:900px]">
        <span
          ref={tiltRef}
          className="relative block transform-3d transition-transform duration-500 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] group-hover:duration-100 motion-reduce:transition-none"
        >
          {/* Marco: una capa recortada de 1px detrás del cuerpo hace de borde */}
          <span
            aria-hidden="true"
            className="chamfer absolute inset-0 block bg-line-strong transition-colors group-hover:bg-[color-mix(in_srgb,var(--el)_75%,transparent)]"
          />
          <span className="chamfer relative m-px block overflow-hidden bg-hull">
            <span className="relative block aspect-[3/4] overflow-hidden">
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
              <CardArt
                src={character.image}
                altSrc={altImage}
                alt={altImage ? "Versiones masculina y femenina" : ""}
                priority={priority}
                main={{ checkCached, onLoad, onError }}
                altHandlers={{ checkCached: altCheckCached, onLoad: altOnLoad, onError: altOnError }}
                // Las de prioridad (LCP) no se ocultan: se pintan apenas llegan.
                className={`object-cover object-top transition-opacity duration-300 ${
                  !loaded && !priority ? "opacity-0" : popOut ? "opacity-25" : "opacity-100"
                }`}
                lineClassName={popOut ? "opacity-25" : "opacity-100"}
              />
              <span aria-hidden="true" className={GLARE} />

              {/* Rombo de la vía */}
              <span
                aria-hidden="true"
                className="absolute top-3.5 left-3.5 grid size-[26px] rotate-45 place-items-center border border-(--path) bg-void/80 text-(--path)"
              >
                <PathGlyph path={character.path} className="size-[15px] -rotate-45" />
              </span>
              {/* Etiqueta del elemento: el color siempre va con su nombre */}
              <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 border border-line bg-void/75 px-2 py-0.5 text-[11.5px] text-soft">
                <span aria-hidden="true" className="size-2 rounded-full bg-(--el)" />
                {element.label}
              </span>

              <span
                className={`absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t to-transparent pt-[18px] pb-[7px] ${rarity.strip}`}
              >
                <Stars count={character.rarity} className={rarity.star} />
              </span>
            </span>

            <span className="relative block px-3 pt-2.5 pb-3">
              <h3 className="line-clamp-2 min-h-[2.5em] font-display text-sm leading-tight font-semibold text-ivory">
                {character.name}
              </h3>
              <span className="mt-1.5 flex h-4 items-center justify-between gap-2 text-xs text-mute">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <PathGlyph path={character.path} className="size-3.5 flex-none" />
                  <span className="truncate">{path.label}</span>
                </span>
                {character.energy !== null && (
                  <span className="flex-none" title="Energía necesaria para la definitiva">
                    <span className="sr-only">Energía de definitiva: </span>
                    <span className="font-mono text-ivory">{character.energy}</span>
                    <span aria-hidden="true"> EN</span>
                  </span>
                )}
              </span>
            </span>
          </span>

          {/* Figura que se despega del marco. Va FUERA del cuerpo recortado (clip-path
              aplana el 3D) y se adelanta con translateZ. Solo existe mientras hay hover. */}
          {popOut && (
            <span
              aria-hidden="true"
              className="pop-in pointer-events-none absolute -inset-x-3 -top-6 block aspect-[3/4] drop-shadow-[0_18px_20px_rgba(0,0,0,0.6)] [transform:translateZ(70px)]"
            >
              {/* La máscara funde la parte inferior para no tapar nombre ni vía */}
              <span className="relative block size-full [mask-image:linear-gradient(#000_55%,transparent_80%)]">
                <CardArt
                  src={character.image}
                  altSrc={altImage}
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
