import Image from "next/image";
import Link from "next/link";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { ELEMENTS, PATHS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { MaterialCharacter } from "../interfaces/material.interface";
import { H2 } from "../utils/material.styles";

function CharacterUsageCard({ character }: { character: MaterialCharacter }) {
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const rarityStyle = RARITY_STYLE[character.rarity];

  return (
    <Link
      href={ROUTES.character(character.id)}
      className={`group relative block h-full p-px ${FOCUS_RING}`}
    >
      <span
        aria-hidden="true"
        className="chamfer absolute inset-0 block bg-line-strong transition-colors group-hover:bg-brass/70"
      />
      <div className="chamfer relative flex h-full min-w-0 items-center gap-3.5 bg-hull p-3.5 transition-colors group-hover:bg-hull-2">
        <div
          className={`relative size-14 shrink-0 overflow-hidden rounded-xs border border-line bg-void/70 bg-gradient-to-t ${rarityStyle.strip} to-transparent`}
        >
          {character.icon ? (
            <Image
              src={character.icon}
              alt=""
              width={56}
              height={56}
              sizes="56px"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-full items-center justify-center font-display text-lg font-bold text-mute"
            >
              {character.name.slice(0, 1)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-body font-semibold text-ivory transition-colors group-hover:text-brass">
              {character.name}
            </p>
            <span className={`shrink-0 font-mono text-xs ${rarityStyle.chip}`}>
              <span aria-hidden="true">★{character.rarity}</span>
              <span className="sr-only">Rareza {character.rarity}</span>
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
            <span className="inline-flex items-center gap-1" style={{ color: element.text }}>
              {element.label} 
            </span>
            <span className="inline-flex items-center gap-1">
              <PathGlyph path={character.path} className="size-3.5 shrink-0" />
              <span>{path.label}</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/**
 * Personajes que utilizan el material en sus ascensiones, en una grilla responsive de tarjetas
 * enlazadas a la ficha de cada personaje. No dibuja nada si ningún personaje lo usa.
 */
export function MaterialCharacters({ characters }: { characters: MaterialCharacter[] }) {
  if (characters.length === 0) return null;

  return (
    <section aria-labelledby="characters-heading">
      <h2 id="characters-heading" className={H2}>
        Personajes que lo usan para ascender
        <span className="ml-2 align-middle font-mono text-base font-medium text-mute">
          {characters.length}
        </span>
      </h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {characters.map((character) => (
          <li key={character.id}>
            <CharacterUsageCard character={character} />
          </li>
        ))}
      </ul>
    </section>
  );
}
