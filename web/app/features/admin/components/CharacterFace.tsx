import Image from "next/image";
import type { CSSProperties } from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { ELEMENTS } from "../../../core/utils/game.meta";
import type { FaceCharacter } from "../interfaces/content-status.interface";

interface CharacterFaceProps {
  character: FaceCharacter;
  /** En gris; recupera el color cuando el ancestro `group` recibe hover o foco. */
  muted?: boolean;
  /** Tamaño del marco. */
  className?: string;
  /** Ancho en pantalla de la imagen, para next/image. */
  sizes?: string;
}

/**
 * Retrato con el borde del elemento y el ícono de vía. Es decorativo: el control que lo
 * contiene debe nombrar al personaje con su elemento y su vía.
 */
export function CharacterFace({
  character,
  muted = false,
  className = "size-[76px]",
  sizes = "76px",
}: CharacterFaceProps) {
  const color = character.element ? ELEMENTS[character.element].color : "var(--color-line-strong)";
  return (
    <span
      aria-hidden="true"
      style={{ "--el": color } as CSSProperties}
      className={`relative block flex-none border group-hover:shadow-[0_0_14px_color-mix(in_srgb,var(--el)_60%,transparent)] ${
        muted ? "border-line-strong" : "border-(--el)"
      } ${character.icon ? "" : "bg-hull-2"} ${className}`}
    >
      {character.icon && (
        <Image
          src={character.icon}
          alt=""
          fill
          sizes={sizes}
          className={`bg-hull-2 object-cover ${
            muted
              ? "brightness-[0.62] grayscale group-hover:brightness-100 group-hover:grayscale-0 group-focus-visible:brightness-100 group-focus-visible:grayscale-0"
              : ""
          }`}
        />
      )}
      <span className="absolute -right-px -bottom-px grid size-[22px] place-items-center bg-void text-soft">
        {character.path ? (
          <PathGlyph path={character.path} className="size-4" />
        ) : (
          <span className="font-mono text-sm leading-none font-semibold">?</span>
        )}
      </span>
    </span>
  );
}
