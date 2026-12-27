import { useId } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { RELIC_SLOT_LABEL } from "../../characters/utils/character.builds";
import type { BuildDraft } from "../interfaces/build-draft.interface";
import type { MainStatSlot } from "../interfaces/publish.interface";
import { MAX_MAIN_STATS_PER_SLOT } from "../utils/build-draft";
import type { MainStatSlotOptions } from "../utils/main-stat-options";

interface MainStatPickerProps {
  slots: readonly MainStatSlotOptions[];
  selected: BuildDraft["mainStats"];
  onToggle: (slot: MainStatSlot, type: string, name: string) => void;
}

/** Estadísticas principales por ranura; el número marca el orden de preferencia. */
export function MainStatPicker({ slots, selected, onToggle }: MainStatPickerProps) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-titulo`} className="min-w-0">
      <h2
        id={`${id}-titulo`}
        className="font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        Estadísticas principales
      </h2>
      <p className="mt-2 mb-5 max-w-[60ch] text-mute">
        Hasta {MAX_MAIN_STATS_PER_SLOT} por ranura. El orden en que las eliges es el de preferencia.
      </p>
      <div className="grid grid-cols-1 gap-x-9 gap-y-6 min-[701px]:grid-cols-2">
        {slots.map(({ slot, options }) => {
          const chosen = selected[slot];
          const full = chosen.length >= MAX_MAIN_STATS_PER_SLOT;
          return (
            <div key={slot} role="group" aria-labelledby={`${id}-${slot}`} className="min-w-0">
              <h3 id={`${id}-${slot}`} className="mb-2.5 font-semibold">
                {RELIC_SLOT_LABEL[slot]}{" "}
                <span className="font-mono text-sm font-normal text-mute tabular-nums">
                  {chosen.length}/{MAX_MAIN_STATS_PER_SLOT}
                </span>
              </h3>
              {options.length === 0 ? (
                <p className="text-sm text-mute">Sin opciones: falta sincronizar las reliquias.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {options.map(({ property, name }) => {
                    const place = chosen.indexOf(property) + 1;
                    return (
                      <button
                        key={property}
                        type="button"
                        aria-pressed={place > 0}
                        aria-disabled={place === 0 && full}
                        aria-label={place > 0 ? `${name}, preferencia ${place}` : name}
                        onClick={() => onToggle(slot, property, name)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-xs border border-line-strong px-3 text-left text-[15px] leading-tight text-soft not-aria-disabled:hover:border-brass not-aria-disabled:hover:text-ivory aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-faint aria-pressed:border-brass aria-pressed:bg-hull-2 aria-pressed:text-ivory ${FOCUS_RING}`}
                      >
                        {place > 0 && (
                          <span aria-hidden="true" className="font-mono font-semibold text-brass">
                            {place}
                          </span>
                        )}
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
