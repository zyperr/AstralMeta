import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { GameText } from "../../../core/components/GameText";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { Stars } from "../../../core/components/Stars";
import { PATHS, RARITY_STYLE, type ElementId } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { TIER_STYLE } from "../../../core/utils/tier-style";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  BuildLightCone,
  BuildPriority,
  BuildSet,
  BuildSetBonus,
} from "../interfaces/character.interface";
import { describeImpact, formatNumber } from "../utils/character.builds";

/** Estilo de los títulos de la sección de builds (el nivel de heading lo decide cada uso). */
export const H3 = "font-body text-lg font-semibold text-ivory";

/** Etiqueta menor en mayúsculas (rótulos de grupo y de bonus). */
export const LABEL = "font-mono text-xs font-medium tracking-wide text-brass uppercase";

/** Marco chamfer de las tarjetas (mismo patrón que los eidolones). `as` permite usarlo fuera de una lista. */
export function Card({
  children,
  as: Tag = "li",
  className = "",
}: {
  children: ReactNode;
  as?: "li" | "div";
  className?: string;
}) {
  return (
    <Tag className={`relative min-w-0 [--cut:14px] ${className}`}>
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px h-[calc(100%-2px)] min-w-0 bg-hull p-4 sm:p-5">
        {children}
      </div>
    </Tag>
  );
}

export function PriorityChip({ priority }: { priority: BuildPriority }) {
  return (
    <span
      className={`chamfer grid size-8 flex-none place-items-center font-display text-base font-bold [--cut:6px] ${TIER_STYLE[priority]}`}
    >
      <span className="sr-only">Prioridad </span>
      {priority}
    </span>
  );
}

export function ItemIcon({
  src,
  name,
  className = "",
}: {
  src: string;
  name: string;
  className?: string;
}) {
  return (
    <div className={`relative size-14 flex-none overflow-hidden rounded-xs bg-void/60 ${className}`}>
      {src && (
        <Image
          src={src}
          alt={`Icono de ${name}`}
          width={56}
          height={56}
          sizes="56px"
          className="size-14 object-contain"
        />
      )}
    </div>
  );
}

export function Note({ note }: { note: string | null }) {
  if (!note) return null;
  return (
    <p className="mt-3 text-sm leading-relaxed text-soft">
      <span className="font-mono text-xs font-medium tracking-wide text-brass uppercase">Nota: </span>
      {note}
    </p>
  );
}

/** Rareza y vía del cono. */
export function ConeMeta({ cone }: { cone: BuildLightCone }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
      <Stars count={cone.rarity} size={14} className={RARITY_STYLE[cone.rarity].chip} />
      <span className="inline-flex items-center gap-1.5">
        <PathGlyph path={cone.path} className="size-4 flex-none" />
        {PATHS[cone.path].label}
      </span>
    </div>
  );
}

/** Estadísticas a nivel 80 del cono; no se muestra nada si la API no las trae. */
export function ConeStats({ cone }: { cone: BuildLightCone }) {
  if (!cone.stats) return null;
  const stats = `PV ${formatNumber(cone.stats.hp)} · ATQ ${formatNumber(cone.stats.atk)} · DEF ${formatNumber(cone.stats.def)}`;
  return (
    <p className="mt-3 font-mono text-sm font-medium break-words text-ivory">
      <span className="sr-only">Estadísticas a nivel 80: </span>
      {stats}
    </p>
  );
}

/** Nombre del cono como enlace a su ficha. */
export function ConeLink({ cone }: { cone: BuildLightCone }) {
  return (
    <Link
      href={ROUTES.lightCone(cone.id, cone.name)}
      className={`transition-colors hover:text-brass ${FOCUS_RING}`}
    >
      {cone.name}
    </Link>
  );
}

/** Tarjeta de un cono alternativo. El nombre es un párrafo: el heading lo pone el grupo que la contiene. */
export function LightConeCard({ cone }: { cone: BuildLightCone }) {
  return (
    <Card>
      <div className="flex items-start gap-3 sm:gap-4">
        <ItemIcon src={cone.icon} name={cone.name} />
        <div className="min-w-0 flex-1">
          <p className={`${H3} break-words`}>
            <ConeLink cone={cone} />
          </p>
          <ConeMeta cone={cone} />
        </div>
        <PriorityChip priority={cone.priority} />
      </div>
      <ConeStats cone={cone} />
      <Note note={cone.note} />
    </Card>
  );
}

function BonusBlock({
  label,
  bonus,
  conditional,
  characterName,
  characterElement,
}: {
  label: string;
  bonus: BuildSetBonus;
  /** true si no hay cálculo porque el efecto depende de condiciones. */
  conditional: boolean;
  characterName: string;
  characterElement: ElementId;
}) {
  const rows = bonus.impacts
    .map((impact) => describeImpact(impact, characterElement, characterName))
    .filter((row) => row !== null);

  return (
    <div className="mt-4 first:mt-0">
      <p className={LABEL}>{label}</p>
      <GameText
        desc={bonus.desc}
        params={[]}
        protectedTerms={[characterName]}
        className="mt-1 text-sm leading-relaxed text-soft"
      />
      {rows.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {rows.map((row, i) => (
            <li
              key={i}
              className={`min-w-0 text-sm break-words ${row.status === "not_applies" ? "text-faint" : ""}`}
            >
              <span
                className={`font-mono font-medium ${row.status === "not_applies" ? "text-faint" : "text-ivory"}`}
              >
                {row.status === "not_applies" && <span aria-hidden="true">✕ </span>}
                {row.text}
              </span>
              {row.detail && (
                <span className={row.status === "not_applies" ? "text-faint" : "text-mute"}>
                  {" "}
                  · {row.detail}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {conditional && rows.length === 0 && (
        <p className="mt-2 text-sm text-mute">Efecto condicional: no se calcula.</p>
      )}
    </div>
  );
}

/**
 * Tarjeta de un set de reliquias u ornamento con sus bonus. Por defecto el nombre es un párrafo
 * (grupo de alternativas); con `heading` es un H4 (build principal) y `as="div"` la saca de una lista.
 */
export function SetCard({
  set,
  characterName,
  characterElement,
  heading = false,
  as,
}: {
  set: BuildSet;
  characterName: string;
  characterElement: ElementId;
  heading?: boolean;
  as?: "li" | "div";
}) {
  const Title = heading ? "h4" : "p";
  return (
    <Card as={as}>
      <div className="flex items-start gap-3 sm:gap-4">
        <ItemIcon src={set.icon} name={set.name} />
        <Title className={`${H3} min-w-0 flex-1 break-words`}>{set.name}</Title>
        <PriorityChip priority={set.priority} />
      </div>
      <div className="mt-4">
        <BonusBlock
          label="2 piezas"
          bonus={set.twoPiece}
          conditional={false}
          characterName={characterName}
          characterElement={characterElement}
        />
        {set.fourPiece && (
          <BonusBlock
            label="4 piezas"
            bonus={set.fourPiece}
            conditional
            characterName={characterName}
            characterElement={characterElement}
          />
        )}
      </div>
      <Note note={set.note} />
    </Card>
  );
}
