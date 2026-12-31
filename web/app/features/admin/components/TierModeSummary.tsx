import { TIER_STYLE } from "../../../core/utils/tier-style";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TierModeStatus } from "../interfaces/content-status.interface";
import { GuardedLink } from "../../../core/components/UnsavedChanges";

const CARD = "grid h-full content-start gap-1 py-3 text-mute min-[701px]:px-5 min-[701px]:py-[18px] min-[701px]:group-first:pl-0";

function ModeCard({ status }: { status: TierModeStatus }) {
  return (
    <>
      <strong className="font-display text-[1.15rem] font-semibold wrap-anywhere text-ivory">
        {status.label}
      </strong>
      <span aria-hidden="true" className="mt-2 mb-1 flex h-2.5 gap-0.5">
        {status.segments.length > 0 ? (
          status.segments.map((segment) => (
            <i
              key={segment.tier}
              title={`${segment.tier}: ${segment.count}`}
              style={{ flex: segment.count }}
              className={segment.rank ? TIER_STYLE[segment.rank] : "border border-brass"}
            />
          ))
        ) : (
          <i className="flex-1 border border-dashed border-line-strong" />
        )}
      </span>
      {status.breakdown && <span className="sr-only">{status.breakdown}.</span>}
      <span>{status.summary}</span>
      {status.updatedLabel && (
        <span className="text-sm text-faint">Actualizada el {status.updatedLabel}</span>
      )}
    </>
  );
}

/** Los modos de juego en columnas, con la proporción de cada tier. */
export function TierModeSummary({ tiers }: { tiers: readonly TierModeStatus[] }) {
  return (
    <ul className="grid grid-cols-1 border-y border-line min-[701px]:grid-cols-3">
      {tiers.map((status) => (
        <li
          key={status.mode}
          className="group relative min-w-0 border-line not-first:border-t min-[701px]:not-first:border-t-0 min-[701px]:not-first:border-l"
        >
          {status.href ? (
            <GuardedLink
              href={status.href}
              prefetch={false}
              className={`${CARD} hover:bg-hull ${FOCUS_RING}`}
            >
              <ModeCard status={status} />
            </GuardedLink>
          ) : (
            <div className={CARD}>
              <ModeCard status={status} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
