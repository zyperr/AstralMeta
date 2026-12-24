import Image from "next/image";
import type { SummaryCardData, SummaryIcon } from "../interfaces/character.interface";

const POINT_STYLE = {
  pro: { sign: "+", color: "text-emerald-300" },
  con: { sign: "−", color: "text-rose-300" },
};

function BuildIcon({ item }: { item: SummaryIcon }) {
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <span className="block size-11 flex-none">
        {item.icon && (
          <Image
            src={item.icon}
            alt=""
            width={44}
            height={44}
            sizes="44px"
            className="size-11 object-contain"
          />
        )}
      </span>
      <span className="max-w-full text-xs leading-snug break-words text-mute">
        <span className="sr-only">{item.label}: </span>
        {item.name}
        {item.pieces !== null && (
          <>
            <span aria-hidden="true" className="whitespace-nowrap">
              {" "}
              ×{item.pieces}
            </span>
            <span className="sr-only">, {item.pieces} piezas</span>
          </>
        )}
      </span>
    </li>
  );
}

function PointList({
  title,
  points,
  kind,
}: {
  title: string;
  points: string[];
  kind: keyof typeof POINT_STYLE;
}) {
  if (points.length === 0) return null;
  const { sign, color } = POINT_STYLE[kind];
  return (
    <div className="min-w-0">
      <h3 className="font-body font-semibold text-ivory">{title}</h3>
      <ul className="mt-1 flex flex-col gap-1">
        {points.map((point, i) => (
          <li key={i} className="flex min-w-0 gap-1.5">
            <span aria-hidden="true" className={`flex-none font-mono font-semibold ${color}`}>
              {sign}
            </span>
            <span className="min-w-0 break-words text-soft">{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Resumen de un vistazo: build principal en íconos, pros, contras y parche. */
export function CharacterSummary({ card }: { card: SummaryCardData }) {
  const { icons, pros, cons, patch } = card;
  const hasPoints = pros.length > 0 || cons.length > 0;

  return (
    <section aria-labelledby="summary-heading" className="relative flow-root min-w-0 [--cut:14px]">
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px min-w-0 bg-hull p-3 text-[13px] leading-snug md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-2 md:gap-x-2">
          <h2 id="summary-heading" className="font-display text-lg font-semibold text-ivory">
            Resumen
          </h2>
          {patch && (
            <span className="slant min-w-0 border border-line-strong px-1.5 py-1 font-display text-[11px] font-semibold break-words text-brass md:px-3 md:text-xs">
              Actualizado: Parche {patch}
            </span>
          )}
        </div>

        {icons.length > 0 && (
          <ul className="mt-2 flex items-start gap-2">
            {icons.map((item) => (
              <BuildIcon key={item.kind} item={item} />
            ))}
          </ul>
        )}

        {hasPoints && (
          <div
            className={`mt-3 grid gap-x-3 ${pros.length > 0 && cons.length > 0 ? "grid-cols-2" : "grid-cols-1"} ${icons.length > 0 ? "border-t border-line pt-3" : ""}`}
          >
            <PointList title="Pros" points={pros} kind="pro" />
            <PointList title="Contras" points={cons} kind="con" />
          </div>
        )}
      </div>
    </section>
  );
}
