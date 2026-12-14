import type {
  BonusTag,
  LightConeSource,
  PathId,
  Rarity,
} from "../interfaces/light-cone.interface";

export interface PathMeta {
  label: string;
  /** Color de acento de la vía (arte y estados activos). */
  color: string;
  /** Tono oscuro de la vía, para el fondo del arte. */
  deep: string;
  /** Trazos SVG (viewBox 24x24) del emblema. */
  glyph: string[];
  /** Ícono oficial de la vía (PNG/WebP con alfa) servido desde /public. */
  icon?: string;
}

export const PATHS: Record<PathId, PathMeta> = {
  destruction: {
    label: "Destrucción",
    icon: "/paths/destruction.webp",
    color: "#ef7a4d",
    deep: "#5a1f2c",
    glyph: ["M4 4l8 6 8-6-5 9 5 7-8-5-8 5 5-7z"],
  },
  hunt: {
    label: "Cacería",
    icon: "/paths/hunt.webp",
    color: "#45c6e6",
    deep: "#0f3f5c",
    glyph: [
      "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z",
      "M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5",
    ],
  },
  erudition: {
    label: "Erudición",
    icon: "/paths/erudition.webp",
    color: "#f0c94f",
    deep: "#4d3a12",
    glyph: ["M12 2l9 10-9 10L3 12z", "M12 8l4 4-4 4-4-4z"],
  },
  harmony: {
    label: "Armonía",
    icon: "/paths/harmony.webp",
    color: "#6fe3a6",
    deep: "#124a3c",
    glyph: [
      "M9 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z",
      "M15 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z",
    ],
  },
  nihility: {
    label: "Nihilidad",
    icon: "/paths/nihility.webp",
    color: "#a283ff",
    deep: "#2f2368",
    glyph: [
      "M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7S5 17 2 12z",
      "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    ],
  },
  preservation: {
    label: "Preservación",
    icon: "/paths/preservation.webp",
    color: "#86b2ff",
    deep: "#1c3470",
    glyph: ["M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z"],
  },
  abundance: {
    label: "Abundancia",
    icon: "/paths/abundance.webp",
    color: "#4fd8b4",
    deep: "#0f4d4a",
    glyph: ["M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"],
  },
  remembrance: {
    label: "Recuerdo",
    icon: "/paths/remembrance.webp",
    color: "#ff8cb8",
    deep: "#5c1f45",
    glyph: ["M15 3a9 9 0 1 0 6 11 7 7 0 0 1-6-11z"],
  },
  elation:{
    label: "Exultación",
    icon: "/paths/elation.webp",
    color: "#EB6DEB",
    deep: "#5c1f45",
    glyph: ["M2 10c1.5-2 4-3 7-3s5.5 1 7 3",
      "M22 10c-1.5-2-4-3-7-3",
      "M4 14c2 3 5 5 8 5s6-2 8-5"
    ]
  }
};

export const PATH_ORDER: PathId[] = [
  "destruction",
  "hunt",
  "erudition",
  "harmony",
  "nihility",
  "preservation",
  "abundance",
  "remembrance",
  "elation"
];

export const SOURCE_LABEL: Record<LightConeSource, string> = {
  exclusive: "Exclusivo",
  gacha: "Gacha",
  shop: "Tienda",
  event: "Evento",
};

export const BONUS_LABEL: Record<BonusTag, string> = {
  crit_rate: "Prob. CRIT",
  crit_dmg: "Daño CRIT",
  err: "Recuperación de energía",
  dmg: "Daño",
  spd: "Velocidad",
  break: "Efecto de ruptura",
  ehr: "Prob. de efecto",
};

export const BONUS_ORDER: BonusTag[] = [
  "crit_rate",
  "crit_dmg",
  "dmg",
  "err",
  "spd",
  "break",
  "ehr",
];

/** Topes de referencia (cono de 5★ a nivel 80) para dibujar las barras de estadísticas. */
export const STAT_CAP = { hp: 1270, atk: 635, def: 606 } as const;

export const initials = (name: string) =>
  name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Anillo de foco visible, común a todos los controles. */
export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lc-brass";

/** Clases por rareza: franja de la carta, color de las estrellas y barra de uso. */
export const RARITY_STYLE: Record<
  Rarity,
  { strip: string; star: string; bar: string; chip: string }
> = {
  5: {
    strip: "from-lc-gold/80",
    star: "text-[#ffe7a6]",
    bar: "from-[#b8802a] to-lc-gold",
    chip: "text-lc-gold",
  },
  4: {
    strip: "from-lc-amethyst/70",
    star: "text-[#e0d0ff]",
    bar: "from-[#6f4bc4] to-lc-amethyst",
    chip: "text-lc-amethyst",
  },
  3: {
    strip: "from-lc-azure/70",
    star: "text-[#d4e6ff]",
    bar: "from-[#3f77c4] to-lc-azure",
    chip: "text-lc-azure",
  },
};
