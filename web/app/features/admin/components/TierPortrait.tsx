import type { ComponentProps } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import { characterDetail } from "../utils/content-status.labels";
import { CharacterFace } from "./CharacterFace";

const FRAME =
  "size-16 group-aria-pressed:outline-3 group-aria-pressed:outline-offset-2 group-aria-pressed:outline-ivory";

type TierPortraitProps = Omit<ComponentProps<"button">, "type" | "title" | "children"> & {
  character: PanelCharacter;
  /** En las filas de tiers el retrato se achica en pantallas angostas. */
  compact?: boolean;
};

/** Retrato que se puede tocar. El `aria-label` lo pone quien lo usa. */
export function TierPortrait({ character, compact = false, className = "", ...props }: TierPortraitProps) {
  return (
    <button
      {...props}
      type="button"
      title={characterDetail(character)}
      className={`group flex w-[76px] flex-col items-center gap-[5px] text-center text-xs leading-[1.2] text-mute hover:text-ivory aria-pressed:text-ivory ${
        compact ? "max-[701px]:w-[74px]" : ""
      } ${FOCUS_RING} ${className}`}
    >
      <CharacterFace
        character={character}
        className={compact ? `${FRAME} max-[701px]:size-[58px]` : FRAME}
        sizes="64px"
      />
      <span aria-hidden="true" className="line-clamp-2 w-full wrap-anywhere">
        {character.name}
      </span>
    </button>
  );
}
