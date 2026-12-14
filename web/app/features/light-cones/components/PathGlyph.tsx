import type { PathId } from "../interfaces/light-cone.interface";
import { PATHS } from "../utils/light-cone.utils";

const ALL_GLYPH = [
  "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
];

interface PathGlyphProps {
  path: PathId | "all";
  className?: string;
}

/** Emblema de vía. Dibujo propio, no usa los íconos oficiales del juego. */
export function PathGlyph({ path, className }: PathGlyphProps) {
  const strokes = path === "all" ? ALL_GLYPH : PATHS[path].glyph;
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {strokes.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
