"use client";

import { useCallback, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { Stars } from "../../../core/components/Stars";
import { PATHS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { LightCone } from "../interfaces/light-cone.interface";
import { SOURCE_LABEL } from "../utils/light-cone.utils";
import { LightConeArt } from "./LightConeArt";

/** Inclinación máxima de la carta, en grados, cuando el cursor llega a un borde. */
const MAX_TILT = 12;

/** Brillo que sigue al cursor. Sus coordenadas (--mx / --my) las escribe handlePointerMove. */
const GLARE =
  "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(circle_at_var(--mx,50%)_var(--my,50%),rgba(255,255,255,0.22),transparent_55%)]";

/** Emblema de la vía. Se dibuja dos veces: en la carta y, con hover, encima del arte que sale del marco. */
function PathBadge({ path, className }: { path: LightCone["path"]; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute grid size-[26px] rotate-45 place-items-center border border-(--path) bg-void/80 text-(--path) ${className}`}
    >
      <PathGlyph path={path} className="size-[15px] -rotate-45" />
    </span>
  );
}

function SourceChip({ source, className }: { source: NonNullable<LightCone["source"]>; className: string }) {
  return (
    <span
      className={`absolute border border-line bg-void/75 px-2 py-0.5 text-[11.5px] text-soft ${className}`}
    >
      {SOURCE_LABEL[source]}
    </span>
  );
}

interface LightConeCardProps {
  cone: LightCone;
  selected: boolean;
  onSelect: (id: string) => void;
}

export function LightConeCard({ cone, selected, onSelect }: LightConeCardProps) {
  const path = PATHS[cone.path];
  const rarity = RARITY_STYLE[cone.rarity];

  // La inclinación NO usa estado de React: se escribe directo en variables CSS
  // (--rx, --ry, --mx, --my) para no volver a renderizar la carta en cada
  // movimiento del mouse. El estado solo guarda si hay hover (para el arte que sale del marco).
  const tiltRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  // El arte que sale del marco espera a que la imagen original haya cargado.
  const [artReady, setArtReady] = useState(false);
  const handleArtLoad = useCallback(() => setArtReady(true), []);

  // Solo reacciona a un mouse real, y respeta "reducir movimiento" del sistema.
  const canAnimate = (e: PointerEvent) =>
    e.pointerType === "mouse" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const handlePointerEnter = (e: PointerEvent) => {
    if (canAnimate(e)) setHovered(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const tilt = tiltRef.current;
    if (!tilt || !canAnimate(e)) return;
    // Se mide el botón (que no gira) y no la carta inclinada, para evitar saltos.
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

  // El arte original se atenúa mientras el duplicado "sale" del marco.
  const popOut = hovered && Boolean(cone.image) && artReady;

  return (
    <button
      type="button"
      data-selected={selected}
      aria-pressed={selected}
      aria-label={`${cone.name}, ${cone.rarity} estrellas, vía ${path.label}`}
      onClick={() => onSelect(cone.id)}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ "--path": path.color } as CSSProperties}
      className={`group relative block w-full cursor-pointer text-left transition duration-200 hover:-translate-y-[3px] hover:drop-shadow-[0_18px_24px_color-mix(in_srgb,var(--path)_38%,transparent)] data-[selected=true]:drop-shadow-[0_0_14px_rgba(232,210,160,0.32)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${FOCUS_RING}`}
    >
      {/* La perspectiva va en un contenedor aparte: el filtro (sombra) del botón aplanaría el 3D. */}
      <span className="block [perspective:900px]">
        <span
          ref={tiltRef}
          className="relative block transform-3d transition-transform duration-500 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] group-hover:duration-100 motion-reduce:transition-none"
        >
          {/* Marco: una capa recortada de 1px detrás del cuerpo hace de borde */}
          <span
            aria-hidden="true"
            className="chamfer absolute inset-0 block bg-line-strong transition-colors group-hover:bg-brass group-data-[selected=true]:bg-ivory"
          />
          <span className="chamfer relative m-px block overflow-hidden bg-hull">
            <span className="relative block aspect-[3/3.7] overflow-hidden">
              <LightConeArt
                cone={cone}
                onImageLoad={handleArtLoad}
                className={`absolute inset-0 block size-full object-cover transition-opacity duration-300 ${popOut ? "opacity-25" : ""}`}
              />
              <span aria-hidden="true" className={GLARE} />
              <PathBadge path={cone.path} className="top-3.5 left-3.5" />
              {cone.source && <SourceChip source={cone.source} className="top-2.5 right-5" />}
              <span
                className={`absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t to-transparent pt-[18px] pb-[7px] ${rarity.strip}`}
              >
                <Stars count={cone.rarity} className={rarity.star} />
              </span>
            </span>
            <span className="relative block px-3 pt-2.5 pb-3">
              <span className="line-clamp-2 min-h-[2.5em] font-display text-sm leading-tight font-semibold">
                {cone.name}
              </span>
              <span className="mt-1.5 flex items-baseline justify-between gap-2 text-xs text-mute">
                <span className="min-w-0 truncate">
                  {cone.signatureOf ? `Firma de ${cone.signatureOf}` : path.label}
                </span>
                {cone.pickRate !== undefined && (
                  <span
                    className="flex-none font-display font-semibold text-ivory"
                    title="Tasa de uso en equipos"
                  >
                    {cone.pickRate.toFixed(1)}%
                  </span>
                )}
              </span>
              {cone.pickRate !== undefined && (
                <span aria-hidden="true" className="mt-2 block h-[3px] bg-white/8">
                  <span
                    className={`block h-full bg-linear-to-r ${rarity.bar}`}
                    style={{ width: `${cone.pickRate}%` }}
                  />
                </span>
              )}
            </span>
          </span>

          {/* Arte que se despega del marco. Va FUERA del cuerpo recortado (clip-path
              aplana el 3D) y se adelanta con translateZ. Solo existe mientras hay hover. */}
          {popOut && (
            <span
              aria-hidden="true"
              className="pop-in pointer-events-none absolute -top-2 -inset-x-2 block aspect-[3/3.7] drop-shadow-[0_18px_20px_rgba(0,0,0,0.6)] [transform:translateZ(70px)]"
            >
              <span className="chamfer relative block size-full overflow-hidden [mask-image:linear-gradient(#000_58%,transparent_88%)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cone.image} alt="" className="block size-full object-cover" />
                <span className={GLARE} />
              </span>
              <PathBadge path={cone.path} className="top-[23px] left-[23px]" />
              {cone.source && <SourceChip source={cone.source} className="top-[19px] right-[29px]" />}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
