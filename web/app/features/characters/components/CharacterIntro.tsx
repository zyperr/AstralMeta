import { gameTextToParagraphs, type Gender } from "../../../core/utils/game-text";

interface CharacterIntroProps {
  /** Introducción cruda del juego (con marcadores). */
  intro: string;
  /** Género del Trazacaminos; por defecto "male". */
  gender?: Gender;
}

/** Introducción corta del personaje, un párrafo por línea del texto del juego. */
export function CharacterIntro({ intro, gender = "male" }: CharacterIntroProps) {
  const paragraphs = gameTextToParagraphs(intro, { gender });
  if (paragraphs.length === 0) return null;

  return (
    <div className="max-w-prose space-y-2 font-body text-[15px] leading-relaxed break-words text-soft [text-wrap:pretty] sm:text-base">
      {paragraphs.map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </div>
  );
}
