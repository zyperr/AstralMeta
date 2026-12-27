import { useId } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { BuildItem } from "../interfaces/build-draft.interface";
import type { BuildPriority } from "../interfaces/publish.interface";
import { MAX_NOTE_LENGTH } from "../utils/build-draft";
import { BUILD_PRIORITIES } from "../utils/publish-request";
import { pointLength } from "../utils/summary-draft";
import { BuildItemIcon } from "./BuildItemIcon";
import { IconButton } from "./IconButton";
import { TierSegmented } from "./TierSegmented";

const PRIORITIES = BUILD_PRIORITIES.map((priority) => ({
  value: priority,
  text: priority,
  name: `Prioridad ${priority}`,
}));

interface BuildRowProps {
  item: BuildItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onPriority: (priority: BuildPriority) => void;
  onMove: (delta: -1 | 1) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
}

/** Un cono o set elegido, con su prioridad, su orden y su nota. */
export function BuildRow({
  item,
  canMoveUp,
  canMoveDown,
  onPriority,
  onMove,
  onNote,
  onRemove,
}: BuildRowProps) {
  const id = useId();
  const length = pointLength(item.note);
  return (
    <li data-build-item={item.id} className="border-b border-line py-4 first:pt-0">
      <div
        role="group"
        aria-label={item.name}
        className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5"
      >
        <div className="flex min-w-0 flex-[1_1_220px] items-center gap-3">
          <BuildItemIcon icon={item.icon} />
          <b className="min-w-0 leading-[1.25] wrap-anywhere">{item.name}</b>
        </div>
        <TierSegmented
          label="Prioridad"
          value={item.priority}
          options={PRIORITIES}
          onChange={onPriority}
          className="inline-flex flex-none"
        />
        <div className="flex gap-1.5">
          <IconButton icon="up" label="Subir un puesto" inactive={!canMoveUp} onClick={() => onMove(-1)} />
          <IconButton icon="down" label="Bajar un puesto" inactive={!canMoveDown} onClick={() => onMove(1)} />
          <IconButton icon="close" label={`Quitar ${item.name}`} onClick={onRemove} />
        </div>
        <div className="min-w-0 basis-full">
          <div className="mb-1.5 flex justify-between gap-3 text-sm text-mute">
            <label htmlFor={`${id}-nota`}>Nota (opcional)</label>
            <span
              id={`${id}-cuenta`}
              className={`font-mono text-[13px] ${length > MAX_NOTE_LENGTH ? "text-(--admin-error)" : ""}`}
            >
              {length}/{MAX_NOTE_LENGTH}
            </span>
          </div>
          {/* Sin maxLength: cortaría en silencio un texto pegado. Al publicar se avisa si se pasa. */}
          <textarea
            id={`${id}-nota`}
            rows={2}
            value={item.note}
            onChange={(event) => onNote(event.target.value)}
            aria-describedby={`${id}-cuenta`}
            className={`block w-full min-w-0 resize-y rounded-xs border border-line-strong bg-hull px-3 py-2 text-ivory hover:border-brass ${FOCUS_RING}`}
          />
        </div>
      </div>
    </li>
  );
}
