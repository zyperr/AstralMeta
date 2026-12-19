import Link from "next/link";
import type { Gender } from "../../../core/utils/game-text";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import { genderToSearch } from "../utils/character.adapter";

interface GenderSelectorProps {
  characterId: number;
  gender: Gender;
}

const OPTIONS: { value: Gender; glyph: string; label: string }[] = [
  { value: "male", glyph: "♂", label: "Masculino" },
  { value: "female", glyph: "♀", label: "Femenino" },
];

const OPTION =
  `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xs border border-line px-3 text-[13.5px] text-mute transition-colors hover:border-line-strong hover:text-ivory aria-[current=true]:border-ivory aria-[current=true]:bg-ivory aria-[current=true]:font-semibold aria-[current=true]:text-void ${FOCUS_RING}`;

/**
 * Selector de versión del Trazacaminos. Usa enlaces (no radiogroup ni botones) porque el
 * estado vive en la URL (?genero=femenino): funciona sin JS, se puede compartir y el
 * seleccionado se marca con aria-current (aria-pressed no es válido en enlaces).
 */
export function GenderSelector({ characterId, gender }: GenderSelectorProps) {
  return (
    <div role="group" aria-label="Versión del Trazacaminos" className="flex flex-wrap gap-2">
      {OPTIONS.map((option) => (
        <Link
          key={option.value}
          href={`${ROUTES.character(characterId)}${genderToSearch(option.value)}`}
          replace
          scroll={false}
          aria-current={gender === option.value ? "true" : undefined}
          className={OPTION}
        >
          <span aria-hidden="true" className="text-base leading-none">
            {option.glyph}
          </span>
          <span className="sr-only sm:not-sr-only">{option.label}</span>
        </Link>
      ))}
    </div>
  );
}
