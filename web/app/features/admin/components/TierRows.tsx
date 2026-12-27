import { TIER_STYLE, type TierRank } from "../../../core/utils/tier-style";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierDraft } from "../interfaces/tier-editor.interface";
import { TIER_ORDER } from "../utils/publish-request";
import { placedLabel } from "../utils/tier-labels";
import { TierPortrait } from "./TierPortrait";

interface TierRowsProps {
  label: string;
  draft: TierDraft;
  characters: ReadonlyMap<number, PanelCharacter>;
  destination: TierRank;
  selected: number | null;
  /** `keyboard` indica que se activó sin puntero. */
  onSelect: (id: number, keyboard: boolean) => void;
}

/** Las filas de SS a C con los personajes ubicados. */
export function TierRows({ label, draft, characters, destination, selected, onSelect }: TierRowsProps) {
  return (
    <ol aria-label={`Tiers de ${label}`}>
      {TIER_ORDER.map((tier) => {
        const ids = draft.tiers[tier];
        return (
          <li
            key={tier}
            className="mb-2 grid grid-cols-[44px_minmax(0,1fr)] gap-2 min-[701px]:grid-cols-[64px_minmax(0,1fr)]"
          >
            <span
              className={`chamfer grid min-h-28 place-items-center font-display text-[1.3rem] font-bold [--cut:10px] min-[701px]:text-[1.7rem] ${TIER_STYLE[tier]}`}
            >
              <span className="sr-only">Tier </span>
              {tier}
            </span>
            <ul
              className={`flex min-w-0 flex-wrap content-start gap-x-0.5 gap-y-2.5 border px-1 py-2 min-[701px]:gap-x-1.5 min-[701px]:p-2.5 ${
                tier === destination ? "border-brass bg-hull" : "border-line bg-hull/60"
              }`}
            >
              {ids.map((id, index) => {
                const character = characters.get(id);
                if (!character) return null;
                return (
                  <li key={id}>
                    <TierPortrait
                      character={character}
                      compact
                      data-placed={id}
                      aria-pressed={selected === id}
                      aria-label={placedLabel(character, { tier, index, count: ids.length })}
                      onClick={(event) => onSelect(id, event.detail === 0)}
                    />
                  </li>
                );
              })}
              {ids.length === 0 && <li className="self-center pl-1 text-[14.5px] text-faint">Sin personajes</li>}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
