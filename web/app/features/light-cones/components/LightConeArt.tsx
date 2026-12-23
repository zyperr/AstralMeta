import { useId } from "react";
import { PATHS } from "../../../core/utils/game.meta";
import type { LightCone } from "../interfaces/light-cone.interface";
import { LightConeImage } from "./LightConeImage";

/** Generador pseudoaleatorio determinista: el mismo id siempre dibuja el mismo arte. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

interface LightConeArtProps {
  cone: LightCone;
  className?: string;
  /** Atributo `sizes` de next/image (el arte SVG provisional lo ignora). */
  sizes: string;
  /** Carga con prioridad (LCP); el arte SVG provisional lo ignora. */
  priority?: boolean;
  /** Se llama cuando la imagen del cono terminó de cargar (no aplica al arte provisional). */
  onImageLoad?: () => void;
}

/**
 * Arte del cono. Si el cono trae `image` se muestra; si no, se dibuja un arte
 * provisional con el color de su vía (órbitas, haces de luz y destellos).
 */
export function LightConeArt({ cone, className, sizes, priority, onImageLoad }: LightConeArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  if (cone.image) {
    return (
      <LightConeImage
        src={cone.image}
        deepColor={PATHS[cone.path].deep}
        className={className}
        sizes={sizes}
        priority={priority}
        onLoaded={onImageLoad}
      />
    );
  }

  const path = PATHS[cone.path];
  const rnd = seeded(cone.id);

  const glowX = r1(60 + rnd() * 180);
  const glowY = r1(80 + rnd() * 120);
  const tilt = r1(-14 - rnd() * 14);
  const glyphScale = r1(8 + rnd() * 3);
  const glyphSide = r1(24 * glyphScale);
  const glyphBox = {
    x: r1(150 - glyphSide / 2),
    y: r1(168 - glyphSide / 2),
    width: glyphSide,
    height: glyphSide,
  };
  const beams = Array.from({ length: 3 }, () => ({
    x: r1(rnd() * 320 - 20),
    w: r1(14 + rnd() * 34),
    o: r1((0.06 + rnd() * 0.1) * 100) / 100,
  }));
  const sparks = Array.from({ length: 8 }, () => ({
    x: r1(rnd() * 300),
    y: r1(rnd() * 290),
    s: r1((0.5 + rnd() * 1.1) * 10) / 10,
    o: r1((0.45 + rnd() * 0.5) * 100) / 100,
  }));

  return (
    <svg
      viewBox="0 0 300 400"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={path.deep} />
          <stop offset="1" stopColor="#0a0c1a" />
        </linearGradient>
        <radialGradient
          id={`${uid}-glow`}
          cx={glowX}
          cy={glowY}
          r="170"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor={path.color} stopOpacity="0.55" />
          <stop offset="1" stopColor={path.color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#0a0c1a" stopOpacity="0" />
          <stop offset="1" stopColor="#0a0c1a" stopOpacity="0.85" />
        </linearGradient>
        {path.icon && (
          <mask
            id={`${uid}-icon`}
            maskUnits="userSpaceOnUse"
            style={{ maskType: "alpha" }}
            {...glyphBox}
          >
            <image
              href={path.icon}
              {...glyphBox}
              preserveAspectRatio="xMidYMid meet"
            />
          </mask>
        )}
      </defs>

      <rect width="300" height="400" fill={`url(#${uid}-bg)`} />
      <rect width="300" height="400" fill={`url(#${uid}-glow)`} />

      {path.icon ? (
        <rect
          {...glyphBox}
          fill={path.color}
          fillOpacity="0.17"
          mask={`url(#${uid}-icon)`}
        />
      ) : (
        <g
          transform={`translate(150 168) scale(${glyphScale}) translate(-12 -12)`}
          fill="none"
          stroke={path.color}
          strokeOpacity="0.17"
          strokeWidth="0.35"
          strokeLinejoin="round"
        >
          {path.glyph.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      )}

      <g
        transform={`rotate(${tilt} 150 210)`}
        fill="none"
        stroke={path.color}
        strokeWidth="1"
      >
        <ellipse cx="150" cy="210" rx="128" ry="34" strokeOpacity="0.42" />
        <ellipse cx="150" cy="210" rx="96" ry="24" strokeOpacity="0.24" />
      </g>

      {beams.map((b, i) => (
        <polygon
          key={i}
          points={`${b.x},0 ${r1(b.x + b.w)},0 ${r1(b.x + b.w - 150)},400 ${r1(b.x - 150)},400`}
          fill={`url(#${uid}-beam)`}
          opacity={b.o}
        />
      ))}

      {sparks.map((s, i) => (
        <path
          key={i}
          d="M0-6L1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z"
          transform={`translate(${s.x} ${s.y}) scale(${s.s})`}
          fill="#f3eddc"
          opacity={s.o}
        />
      ))}

      <rect width="300" height="400" fill={`url(#${uid}-fade)`} />
    </svg>
  );
}
