import { ELEMENTS } from "../../../core/utils/game.meta";
import type { DescLine, DescToken } from "../utils/skill-description";

interface SkillDescriptionProps {
  lines: DescLine[];
  /** Nivel elegido: forma parte de la key de los valores para relanzar el destello al cambiar. */
  level: number;
}

function renderToken(token: DescToken, index: number, level: number) {
  switch (token.kind) {
    case "text":
      return token.text;
    case "value":
      return (
        <span
          key={token.dynamic ? `${index}-${level}` : index}
          className={`font-display font-semibold text-brass${token.dynamic ? " skill-val" : ""}`}
        >
          {token.text}
        </span>
      );
    case "damage":
      return (
        <span
          key={index}
          className="font-semibold"
          style={{ color: ELEMENTS[token.element].text }}
        >
          {token.text}
        </span>
      );
  }
}

/** Descripción de una habilidad con los valores y el daño elemental resaltados. */
export function SkillDescription({ lines, level }: SkillDescriptionProps) {
  return (
    <div className="flex flex-col gap-2 leading-relaxed text-soft">
      {lines.map((line, i) =>
        line.length === 0 ? null : (
          <p key={i}>{line.map((token, j) => renderToken(token, j, level))}</p>
        ),
      )}
    </div>
  );
}
