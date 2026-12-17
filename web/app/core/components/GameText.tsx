import { parseGameText, type Gender, type GameToken } from "../utils/game-text";
import { ELEMENTS } from "../utils/game.meta";
import { FlashValue } from "./FlashValue";

interface GameTextProps {
  desc: string;
  /** Fila plana de params del nivel o superposición elegido (#1 → params[0]). */
  params: readonly number[] | undefined;
  gender?: Gender;
  /** Términos que no se resaltan aunque lleven números (p. ej. el nombre del personaje). */
  protectedTerms?: string[];
  className?: string;
}

function renderToken(token: GameToken, index: number) {
  switch (token.kind) {
    case "text":
      return token.text;
    case "value":
      return token.dynamic ? (
        <FlashValue key={index} value={token.text} />
      ) : (
        <span key={index} className="font-display font-semibold text-brass">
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

/** Texto del juego con los valores y el daño elemental resaltados. */
export function GameText({ desc, params, gender, protectedTerms, className = "" }: GameTextProps) {
  const lines = parseGameText(desc, params, { gender, protectedTerms });

  return (
    <div className={`flex flex-col gap-2${className ? ` ${className}` : ""}`}>
      {lines.map((line, i) =>
        line.length === 0 ? null : <p key={i}>{line.map((token, j) => renderToken(token, j))}</p>,
      )}
    </div>
  );
}
