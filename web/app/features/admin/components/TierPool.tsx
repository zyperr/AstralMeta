import { useId, type RefObject } from "react";
import type { TierRank } from "../../../core/utils/tier-style";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import { TIER_ORDER } from "../utils/publish-request";
import { addLabel } from "../utils/tier-labels";
import { TierPortrait } from "./TierPortrait";
import { TierSegmented } from "./TierSegmented";

const DESTINATIONS = TIER_ORDER.map((tier) => ({ value: tier, text: tier, name: `Agregar a: ${tier}` }));

interface TierPoolProps {
  /** Los sin asignar que coinciden con la búsqueda. */
  visible: readonly PanelCharacter[];
  total: number;
  destination: TierRank;
  query: string;
  searchRef: RefObject<HTMLInputElement | null>;
  onDestinationChange: (tier: TierRank) => void;
  onQueryChange: (query: string) => void;
  onAdd: (id: number) => void;
  className?: string;
}

/** Panel "Sin asignar": tier de destino, buscador y retratos para agregar. */
export function TierPool({
  visible,
  total,
  destination,
  query,
  searchRef,
  onDestinationChange,
  onQueryChange,
  onAdd,
  className = "",
}: TierPoolProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`chamfer flex min-w-0 flex-col gap-3.5 bg-hull p-3.5 min-[1021px]:sticky min-[1021px]:top-4 min-[1021px]:max-h-[calc(100vh-190px)] min-[1021px]:p-[18px] ${className}`}
    >
      <h2 id={titleId} className="font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]">
        Sin asignar <span className="font-mono text-sm text-mute tabular-nums">{total}</span>
      </h2>
      <div>
        <p className="mb-1.5 text-sm text-mute">Agregar a</p>
        <TierSegmented
          label="Agregar a"
          value={destination}
          options={DESTINATIONS}
          onChange={onDestinationChange}
          className="inline-flex"
        />
      </div>
      <input
        ref={searchRef}
        type="search"
        name="buscar-sin-asignar"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        aria-label="Buscar entre los sin asignar"
        placeholder="Buscar personaje…"
        autoComplete="off"
        className={`h-11 w-full min-w-0 flex-none rounded-xs border border-line-strong bg-hull px-3 text-ivory placeholder:text-faint hover:border-brass ${FOCUS_RING}`}
      />
      <ul className="grid min-h-[150px] grid-cols-[repeat(auto-fill,minmax(76px,1fr))] content-start justify-items-center gap-x-0.5 gap-y-3.5 px-0.5 py-[5px] min-[1021px]:overflow-y-auto min-[1021px]:overscroll-contain min-[1021px]:[scrollbar-color:var(--color-line-strong)_transparent] min-[1021px]:[scrollbar-width:thin]">
        {visible.map((character) => (
          <li key={character.id} className="min-w-0">
            <TierPortrait
              character={character}
              data-pool={character.id}
              aria-label={addLabel(character, destination)}
              onClick={() => onAdd(character.id)}
            />
          </li>
        ))}
        {visible.length === 0 && (
          <li className="col-span-full justify-self-start text-sm text-mute">
            {query.trim()
              ? "Ningún personaje sin asignar coincide con la búsqueda."
              : "Todos los personajes tienen tier."}
          </li>
        )}
      </ul>
    </section>
  );
}
