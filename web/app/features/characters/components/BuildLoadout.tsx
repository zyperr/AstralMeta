import Image from "next/image";
import {
  RARITY_STYLE,
  RELIC_SLOT_LABEL,
  type ElementId,
  type RelicSlot,
} from "../../../core/utils/game.meta";
import type {
  BuildLightCone,
  BuildMainStat,
  BuildSet,
  BuildSetPiece,
} from "../interfaces/character.interface";
import {
  describeImpact,
  formatMainStatValue,
  mainStatFor,
  mainStatOptionsDetail,
  mainStatOptionsLabel,
  mainStatShortLabel,
  pieceFor,
} from "../utils/character.builds";
import {
  Card,
  ConeLink,
  ConeMeta,
  ConeStats,
  H3,
  ItemIcon,
  LABEL,
  Note,
  PriorityChip,
  SetCard,
} from "./BuildCards";

interface BuildLoadoutProps {
  lightCone: BuildLightCone | null;
  relicSet: BuildSet | null;
  planar: BuildSet | null;
  mainStats: BuildMainStat[];
  characterName: string;
  characterElement: ElementId;
}

type SlotSize = "corner" | "center";

/** Posición de cada ranura en la cuadrícula de 3 columnas × 2 filas, y su tamaño. */
const SLOT_LAYOUT: { slot: RelicSlot; place: string; size: SlotSize }[] = [
  { slot: "HEAD", place: "col-start-1 row-start-1", size: "corner" },
  { slot: "HAND", place: "col-start-1 row-start-2", size: "corner" },
  { slot: "NECK", place: "col-start-2 row-start-1", size: "center" },
  { slot: "OBJECT", place: "col-start-2 row-start-2", size: "center" },
  { slot: "FOOT", place: "col-start-3 row-start-1", size: "corner" },
  { slot: "BODY", place: "col-start-3 row-start-2", size: "corner" },
];

const FRAME_SIZE: Record<SlotSize, string> = {
  corner: "size-12 sm:size-16 lg:size-20",
  center: "size-16 sm:size-24",
};

const IMAGE_SIZES: Record<SlotSize, string> = {
  corner: "(min-width: 1024px) 80px, (min-width: 640px) 64px, 48px",
  center: "(min-width: 640px) 96px, 64px",
};

const IMAGE_DIMENSION: Record<SlotSize, number> = { corner: 80, center: 96 };

function PieceSlot({
  slot,
  piece,
  mainStat,
  size,
  place,
}: {
  slot: RelicSlot;
  piece: BuildSetPiece | null;
  mainStat: BuildMainStat | null;
  size: SlotSize;
  place: string;
}) {
  const label = RELIC_SLOT_LABEL[slot];
  const single = mainStat?.options.length === 1 ? mainStat.options[0] : null;
  const detail = mainStat ? mainStatOptionsDetail(mainStat) : "";
  const frame = `relative grid flex-none place-items-center overflow-hidden rounded-full border-2 ${FRAME_SIZE[size]}`;

  return (
    <li
      className={`flex min-w-0 flex-col items-center gap-1.5 ${place} ${size === "center" ? "w-20 sm:w-28" : "w-full"}`}
    >
      {piece ? (
        <div
          title={piece.name}
          className={`${frame} bg-void/60 ${piece.rarity ? RARITY_STYLE[piece.rarity].border : "border-line-strong"}`}
        >
          {piece.icon ? (
            <Image
              src={piece.icon}
              alt={`${label}: ${piece.name}`}
              width={IMAGE_DIMENSION[size]}
              height={IMAGE_DIMENSION[size]}
              sizes={IMAGE_SIZES[size]}
              className="size-full object-contain p-1"
            />
          ) : (
            <span className="sr-only">{`${label}: ${piece.name}`}</span>
          )}
        </div>
      ) : (
        <div className={`${frame} border-dashed border-line-strong`}>
          <span className="sr-only">{`${label}: sin recomendación`}</span>
        </div>
      )}
      <span
        aria-hidden="true"
        className="font-mono text-xs font-medium tracking-wide text-mute uppercase"
      >
        {label}
      </span>
      {mainStat && (
        <>
          <span
            aria-hidden="true"
            title={detail}
            className="-mt-1 max-w-full min-w-0 text-center text-xs leading-tight font-medium break-words text-soft"
          >
            {single ? (
              <>
                {mainStatShortLabel(single.type, single.name)}{" "}
                <span className="font-mono whitespace-nowrap text-ivory">
                  {formatMainStatValue(single)}
                </span>
              </>
            ) : (
              mainStatOptionsLabel(mainStat)
            )}
          </span>
          <span className="sr-only">{`Estadística principal: ${detail}`}</span>
        </>
      )}
    </li>
  );
}

/** Una fila por ranura con la estadística principal y lo que suma al personaje. */
function MainStatList({
  mainStats,
  characterName,
  characterElement,
}: {
  mainStats: BuildMainStat[];
  characterName: string;
  characterElement: ElementId;
}) {
  return (
    <div className="mt-5 border-t border-line pt-4">
      <h4 className={LABEL}>Estadísticas principales (+15, 5★)</h4>
      <ul className="mt-3 flex flex-col gap-2">
        {mainStats.map((stat) => (
          <li
            key={stat.slot}
            className="flex min-w-0 flex-col gap-x-3 gap-y-0.5 text-sm sm:flex-row sm:items-baseline"
          >
            <span className="flex-none font-mono text-xs font-medium tracking-wide text-mute uppercase sm:w-16">
              {RELIC_SLOT_LABEL[stat.slot]}
            </span>
            <ul className="flex min-w-0 flex-1 flex-col gap-0.5">
              {stat.options.map((option, index) => {
                const row = describeImpact(option.impact, characterElement, characterName);
                const muted = row?.status === "not_applies";
                return (
                  <li key={`${stat.slot}-${option.type}`} className="min-w-0 break-words">
                    {index > 0 && <span className="text-mute">o </span>}
                    <span className={`font-semibold ${muted ? "text-faint" : "text-ivory"}`}>
                      {option.name}
                    </span>
                    <span className={muted ? "text-faint" : "text-mute"}>
                      {" "}
                      —{" "}
                    </span>
                    {row ? (
                      <>
                        <span
                          className={`font-mono font-medium ${muted ? "text-faint" : "text-ivory"}`}
                        >
                          {muted && <span aria-hidden="true">✕ </span>}
                          {row.text}
                        </span>
                        {row.detail && (
                          <span className={muted ? "text-faint" : "text-mute"}> · {row.detail}</span>
                        )}
                      </>
                    ) : (
                      <span className="font-mono font-medium text-ivory">
                        {formatMainStatValue(option)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Diagrama de las seis ranuras: cuatro reliquias en las esquinas y esfera y cuerda al centro. */
function RelicDiagram({
  relicSet,
  planar,
  mainStats,
  characterName,
  characterElement,
}: {
  relicSet: BuildSet | null;
  planar: BuildSet | null;
  mainStats: BuildMainStat[];
  characterName: string;
  characterElement: ElementId;
}) {
  return (
    <Card as="div">
      <ul
        aria-label="Piezas de la build"
        className="mx-auto grid max-w-md grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start justify-items-center gap-x-2 gap-y-5"
      >
        {SLOT_LAYOUT.map(({ slot, place, size }) => (
          <PieceSlot
            key={slot}
            slot={slot}
            piece={pieceFor(slot === "NECK" || slot === "OBJECT" ? planar : relicSet, slot)}
            mainStat={mainStatFor(mainStats, slot)}
            size={size}
            place={place}
          />
        ))}
      </ul>
      {mainStats.length > 0 && (
        <MainStatList
          mainStats={mainStats}
          characterName={characterName}
          characterElement={characterElement}
        />
      )}
    </Card>
  );
}

/** Cono principal: horizontal y compacto en móvil, vertical con retrato desde md. */
function LoadoutLightCone({ cone }: { cone: BuildLightCone }) {
  const hasPortrait = cone.portrait !== "";
  return (
    <Card as="div" className="md:self-start">
      <div className="flex min-w-0 items-start gap-3 md:flex-col md:gap-4">
        <ItemIcon src={cone.icon} name={cone.name} className={hasPortrait ? "md:hidden" : ""} />
        {hasPortrait && (
          <div className="relative hidden aspect-[5/7] w-full overflow-hidden rounded-xs bg-void/60 md:block">
            <Image
              src={cone.portrait}
              alt={`Retrato de ${cone.name}`}
              fill
              sizes="(min-width: 768px) 13rem, 96px"
              className="object-cover object-top"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 items-start gap-3 md:w-full md:flex-none">
          <div className="min-w-0 flex-1">
            <h4 className={`${H3} break-words`}>
              <ConeLink cone={cone} />
            </h4>
            <ConeMeta cone={cone} />
          </div>
          <PriorityChip priority={cone.priority} />
        </div>
      </div>
      <ConeStats cone={cone} />
      <Note note={cone.note} />
    </Card>
  );
}

/** Build principal: cono de luz, diagrama de piezas y detalle de los bonus del set y del ornamento. */
export function BuildLoadout({
  lightCone,
  relicSet,
  planar,
  mainStats,
  characterName,
  characterElement,
}: BuildLoadoutProps) {
  if (!lightCone && !relicSet && !planar) return null;
  const hasRelics = relicSet !== null || planar !== null || mainStats.length > 0;

  return (
    <div className="min-w-0">
      <h3 className={H3}>Build principal</h3>
      <div
        className={`mt-3 grid min-w-0 gap-4 ${lightCone && hasRelics ? "md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]" : ""}`}
      >
        {lightCone && <LoadoutLightCone cone={lightCone} />}
        {hasRelics && (
          <div className="flex min-w-0 flex-col gap-4">
            <RelicDiagram
              relicSet={relicSet}
              planar={planar}
              mainStats={mainStats}
              characterName={characterName}
              characterElement={characterElement}
            />
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {relicSet && (
                <SetCard
                  as="div"
                  heading
                  set={relicSet}
                  characterName={characterName}
                  characterElement={characterElement}
                />
              )}
              {planar && (
                <SetCard
                  as="div"
                  heading
                  set={planar}
                  characterName={characterName}
                  characterElement={characterElement}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
