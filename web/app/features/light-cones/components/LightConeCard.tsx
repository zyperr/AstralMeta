import type { CSSProperties } from "react";
import type { LightCone } from "../interfaces/light-cone.interface";
import {
  FOCUS_RING,
  PATHS,
  RARITY_STYLE,
  SOURCE_LABEL,
} from "../utils/light-cone.utils";
import { LightConeArt } from "./LightConeArt";
import { PathGlyph } from "./PathGlyph";
import { Stars } from "./Stars";

interface LightConeCardProps {
  cone: LightCone;
  selected: boolean;
  onSelect: (id: string) => void;
}

export function LightConeCard({ cone, selected, onSelect }: LightConeCardProps) {
  const path = PATHS[cone.path];
  const rarity = RARITY_STYLE[cone.rarity];

  return (
    <button
      type="button"
      data-selected={selected}
      aria-pressed={selected}
      aria-label={`${cone.name}, ${cone.rarity} estrellas, vía ${path.label}`}
      onClick={() => onSelect(cone.id)}
      style={{ "--path": path.color } as CSSProperties}
      className={`group relative block w-full cursor-pointer text-left transition duration-200 hover:-translate-y-[3px] data-[selected=true]:drop-shadow-[0_0_14px_rgba(232,210,160,0.32)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${FOCUS_RING}`}
    >
      {/* Marco: una capa recortada de 1px detrás del cuerpo hace de borde */}
      <span
        aria-hidden="true"
        className="lc-chamfer absolute inset-0 block bg-lc-line-strong transition-colors group-hover:bg-lc-brass group-data-[selected=true]:bg-lc-ivory"
      />
      <span className="lc-chamfer relative m-px block overflow-hidden bg-lc-hull">
        <span className="relative block aspect-[3/3.7] overflow-hidden">
          <LightConeArt cone={cone} className="absolute inset-0 block size-full object-cover" />
          <span
            aria-hidden="true"
            className="absolute top-3.5 left-3.5 grid size-[26px] rotate-45 place-items-center border border-(--path) bg-lc-void/80 text-(--path)"
          >
            <PathGlyph path={cone.path} className="size-[15px] -rotate-45" />
          </span>
          {cone.source && (
            <span className="absolute top-2.5 right-5 border border-lc-line bg-lc-void/75 px-2 py-0.5 text-[11.5px] text-lc-text">
              {SOURCE_LABEL[cone.source]}
            </span>
          )}
          <span
            className={`absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t to-transparent pt-[18px] pb-[7px] ${rarity.strip}`}
          >
            <Stars count={cone.rarity} className={rarity.star} />
          </span>
        </span>
        <span className="relative block px-3 pt-2.5 pb-3">
          <span className="line-clamp-2 min-h-[2.5em] font-lc-display text-sm leading-tight font-semibold">
            {cone.name}
          </span>
          <span className="mt-1.5 flex items-baseline justify-between gap-2 text-xs text-lc-mute">
            <span className="min-w-0 truncate">
              {cone.signatureOf ? `Firma de ${cone.signatureOf}` : path.label}
            </span>
            {cone.pickRate !== undefined && (
              <span
                className="flex-none font-lc-display font-semibold text-lc-ivory"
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
    </button>
  );
}
