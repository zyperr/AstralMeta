import type { Ref } from "react";
import type { TierRank } from "../../../core/utils/tier-style";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierPlace } from "../interfaces/tier-editor.interface";
import { TIER_ORDER } from "../utils/publish-request";
import { placeDetail } from "../utils/tier-labels";
import { CharacterFace } from "./CharacterFace";
import { IconButton } from "./IconButton";
import { PANEL_BUTTON } from "./panel-ui";
import { TierSegmented } from "./TierSegmented";

const TARGETS = TIER_ORDER.map((tier) => ({ value: tier, text: tier, name: `Mover a: ${tier}` }));

interface TierMoveBarProps {
  character: PanelCharacter;
  place: TierPlace;
  /** El grupo "Mover a", para llevarle el foco. */
  tiersRef: Ref<HTMLDivElement>;
  onMove: (tier: TierRank) => void;
  onShift: (delta: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** Acciones sobre el personaje elegido, dentro de la barra de publicación. */
export function TierMoveBar({ character, place, tiersRef, onMove, onShift, onRemove, onClose }: TierMoveBarProps) {
  return (
    <div
      role="group"
      aria-label={`Mover ${character.name}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
      className="flex w-full min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2.5 max-[701px]:gap-2"
    >
      <div className="flex min-w-0 flex-[1_1_200px] items-center gap-3 leading-[1.25] max-[701px]:basis-full">
        <CharacterFace character={character} className="size-11" sizes="44px" />
        <p className="min-w-0 wrap-anywhere">
          <b className="block">{character.name}</b>
          <small className="block text-sm text-mute">{placeDetail(character, place)}</small>
        </p>
      </div>
      <TierSegmented
        ref={tiersRef}
        label="Mover a"
        value={place.tier}
        options={TARGETS}
        onChange={onMove}
        className="inline-flex flex-none max-[701px]:flex max-[701px]:basis-full max-[701px]:*:flex-1"
      />
      <div className="flex flex-wrap gap-1.5 max-[701px]:basis-full">
        <IconButton icon="previous" label="Adelantar un puesto" inactive={place.index === 0} onClick={() => onShift(-1)} />
        <IconButton
          icon="next"
          label="Atrasar un puesto"
          inactive={place.index === place.count - 1}
          onClick={() => onShift(1)}
        />
        <button type="button" onClick={onRemove} className={`${PANEL_BUTTON} max-[701px]:flex-1`}>
          Quitar
        </button>
        <IconButton icon="close" label="Cerrar" onClick={onClose} />
      </div>
    </div>
  );
}
