import type { Ref } from "react";
import type { TierRank } from "../../../core/utils/tier-style";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierPlace } from "../interfaces/tier-editor.interface";
import { TIER_ORDER } from "../utils/publish-request";
import { placeDetail } from "../utils/tier-labels";
import { CharacterFace } from "./CharacterFace";
import { PANEL_BUTTON } from "./panel-ui";
import { TierSegmented } from "./TierSegmented";

const TARGETS = TIER_ORDER.map((tier) => ({ value: tier, text: tier, name: `Mover a: ${tier}` }));

const ICON_BUTTON = `grid size-11 flex-none place-items-center rounded-xs border border-line text-soft not-aria-disabled:hover:border-brass not-aria-disabled:hover:text-ivory aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-faint ${FOCUS_RING}`;

const ICONS = {
  previous: "M15 9H3M8 4L3 9l5 5",
  next: "M3 9h12M10 4l5 5-5 5",
  close: "M4 4l10 10M14 4L4 14",
};

interface IconButtonProps {
  icon: keyof typeof ICONS;
  label: string;
  /** En un extremo: se marca con aria-disabled, no disabled, para no perder el foco. */
  inactive?: boolean;
  onClick: () => void;
}

function IconButton({ icon, label, inactive, onClick }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-disabled={inactive}
      aria-label={label}
      title={label}
      className={ICON_BUTTON}
    >
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[18px] fill-none stroke-current stroke-[1.8]"
      >
        <path d={ICONS[icon]} />
      </svg>
    </button>
  );
}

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
