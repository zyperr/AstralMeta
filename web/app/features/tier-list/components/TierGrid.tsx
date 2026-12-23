import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ELEMENTS, PATHS } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TierCharacter, TierRow } from "../interfaces/tier-list.interface";
import { TIER_STYLE } from "../utils/tier-list.utils";

interface TierGridProps {
  rows: readonly TierRow[];
  /** Id del panel; lo referencia `aria-controls` de la pestaña activa. */
  id: string;
  /** Id de la pestaña que lo etiqueta. */
  labelledBy: string;
}

function Portrait({ character }: { character: TierCharacter }) {
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const description = `${character.name}, ${element.label}, ${path.label}`;
  return (
    <Link
      href={ROUTES.character(character.id)}
      aria-label={description}
      title={description}
      style={{ "--el": element.color } as CSSProperties}
      className={`group flex w-[60px] min-w-0 flex-col items-center gap-1 sm:w-[68px] ${FOCUS_RING}`}
    >
      <span className="relative block size-14 overflow-hidden rounded-xs border border-(--el) bg-hull-2 shadow-[0_0_10px_color-mix(in_srgb,var(--el)_30%,transparent)] transition-shadow group-hover:shadow-[0_0_16px_color-mix(in_srgb,var(--el)_65%,transparent)] sm:size-16">
        <Image
          src={character.icon}
          alt=""
          fill
          sizes="(min-width: 640px) 64px, 56px"
          className="object-cover"
        />
      </span>
      <span className="w-full truncate text-center text-[11px] leading-tight text-mute transition-colors group-hover:text-ivory">
        {character.name}
      </span>
    </Link>
  );
}

/** Una fila por tier, de SS a C: etiqueta a la izquierda y retratos a la derecha. */
export function TierGrid({ rows, id, labelledBy }: TierGridProps) {
  return (
    <div role="tabpanel" id={id} aria-labelledby={labelledBy} tabIndex={-1}>
      <ol className="grid gap-2">
        {rows.map((row) => (
          <li key={row.tier} className="grid min-w-0 grid-cols-[48px_minmax(0,1fr)] gap-2 sm:grid-cols-[64px_minmax(0,1fr)]">
            <span
              className={`chamfer grid min-h-[92px] place-items-center font-display text-2xl font-bold [--cut:10px] sm:text-3xl ${TIER_STYLE[row.tier]}`}
            >
              <span aria-hidden="true">{row.tier}</span>
              <span className="sr-only">Tier {row.tier}</span>
            </span>
            <ul className="flex min-w-0 flex-wrap content-start gap-x-1.5 gap-y-2 border border-line bg-hull/60 p-2">
              {row.characters.length > 0 ? (
                row.characters.map((character) => (
                  <li key={character.id} className="min-w-0">
                    <Portrait character={character} />
                  </li>
                ))
              ) : (
                <li className="self-center px-1 text-sm text-faint">
                  <span aria-hidden="true">—</span>
                  <span className="sr-only">Sin personajes en este tier</span>
                </li>
              )}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
