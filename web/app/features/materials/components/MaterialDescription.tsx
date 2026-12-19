import { gameTextToParagraphs } from "../../../core/utils/game-text";

/** Descripción del material, un párrafo por línea del texto del juego. */
export function MaterialDescription({ description }: { description: string }) {
  const paragraphs = gameTextToParagraphs(description);
  if (paragraphs.length === 0) return null;

  return (
    <div className="max-w-prose space-y-2 font-body text-[15px] leading-relaxed break-words text-soft [text-wrap:pretty] sm:text-base">
      {paragraphs.map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </div>
  );
}
