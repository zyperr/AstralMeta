import Image from "next/image";
import Link from "next/link";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { ELEMENTS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TeamMember } from "../interfaces/character-teams.interface";

interface TeamMemberLinkProps {
  member: TeamMember;
  /** Ficha que se está viendo: no se enlaza a sí misma. */
  currentId: number;
  /** Tamaño del retrato: "fluid" llena su columna; "fixed" mide 44 px. */
  size: "fluid" | "fixed";
}

/** Retrato cuadrado con borde de rareza, franja del elemento y glifo de la vía. */
function Portrait({ member, size }: Pick<TeamMemberLinkProps, "member" | "size">) {
  return (
    <span
      className={`relative block flex-none overflow-hidden rounded-xs border bg-hull-2 ${RARITY_STYLE[member.rarity].border} ${
        size === "fluid" ? "aspect-square w-full" : "size-11"
      }`}
    >
      <Image
        src={member.icon}
        alt=""
        fill
        sizes={size === "fluid" ? "(min-width: 640px) 88px, 22vw" : "44px"}
        className="object-cover"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[3px]"
        style={{ background: ELEMENTS[member.element].color }}
      />
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 grid size-4 place-items-center rounded-br-xs bg-void/75 text-ivory"
      >
        <PathGlyph path={member.path} className="size-3" />
      </span>
    </span>
  );
}

/**
 * Personaje de un equipo o compañero, con enlace a su ficha. El nombre accesible suma vía y
 * elemento (hay cinco Trazacaminos y dos Siete de Marzo). La ficha actual no se enlaza a sí misma.
 */
export function TeamMemberLink({ member, currentId, size }: TeamMemberLinkProps) {
  const fluid = size === "fluid";
  const body = (
    <>
      <Portrait member={member} size={size} />
      <span
        className={`min-w-0 text-soft ${fluid ? "mt-1 block truncate text-center text-xs" : "text-sm font-semibold"}`}
      >
        {member.name}
      </span>
    </>
  );
  const layout = fluid ? "block w-full" : "flex min-h-11 items-center gap-3";

  if (member.id === currentId) {
    return (
      <span className={`${layout} ring-1 ring-brass ring-offset-2 ring-offset-hull`} title={`${member.label} (esta ficha)`}>
        {body}
        <span className="sr-only">, esta ficha</span>
      </span>
    );
  }
  return (
    <Link
      href={ROUTES.character(member.id)}
      aria-label={member.label}
      title={member.label}
      className={`${layout} transition-colors hover:[&_span:last-child]:text-ivory ${FOCUS_RING}`}
    >
      {body}
    </Link>
  );
}
