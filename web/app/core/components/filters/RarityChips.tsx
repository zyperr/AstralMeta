import { RARITY_STYLE, type Rarity } from "../../utils/game.meta";
import { Stars } from "../Stars";
import { Chip } from "./Chip";
import { ChipRow } from "./ChipRow";

interface RarityChipsProps {
  value: Rarity | null;
  onChange: (value: Rarity | null) => void;
  rarities: readonly Rarity[];
  count: (value: Rarity | "all") => number;
  label?: string;
  className?: string;
}

export function RarityChips({
  value,
  onChange,
  rarities,
  count,
  label = "Filtrar por rareza",
  className,
}: RarityChipsProps) {
  return (
    <ChipRow label={label} className={className} bleed={false}>
      <Chip pressed={value === null} onClick={() => onChange(null)} count={count("all")}>
        Todas
      </Chip>
      {rarities.map((n) => (
        <Chip
          key={n}
          pressed={value === n}
          onClick={() => onChange(value === n ? null : n)}
          count={count(n)}
          empty={count(n) === 0}
        >
          <span aria-hidden="true">{n}</span>
          <Stars count={1} size={13} decorative className={RARITY_STYLE[n].chip} />
          <span className="sr-only">{n} estrellas</span>
        </Chip>
      ))}
    </ChipRow>
  );
}
