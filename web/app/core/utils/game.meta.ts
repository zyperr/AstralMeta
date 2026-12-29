/** Datos del juego compartidos por todas las features (vías, elementos, rarezas y ranuras de reliquia). */

export type PathId =
  | "destruction"
  | "hunt"
  | "erudition"
  | "harmony"
  | "nihility"
  | "preservation"
  | "abundance"
  | "remembrance"
  | "elation";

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
  elation: {
    label: "Exultación",
    icon: "/paths/elation.webp",
    color: "#EB6DEB",
    deep: "#5c1f45",
    glyph: [
      "M2 10c1.5-2 4-3 7-3s5.5 1 7 3",
      "M22 10c-1.5-2-4-3-7-3",
      "M4 14c2 3 5 5 8 5s6-2 8-5",
    ],
  },
};

/** Orden en que se muestran las vías en los filtros. */
export const PATH_ORDER: PathId[] = [
  "destruction",
  "hunt",
  "erudition",
  "harmony",
  "nihility",
  "preservation",
  "abundance",
  "remembrance",
  "elation",
];

/** Nombre interno de la vía en la API -> id que usa la pantalla. */
export const PATH_FROM_API: Record<string, PathId> = {
  Warrior: "destruction",
  Rogue: "hunt",
  Mage: "erudition",
  Shaman: "harmony",
  Warlock: "nihility",
  Knight: "preservation",
  Priest: "abundance",
  Memory: "remembrance",
  Elation: "elation",
};

export type ElementId =
  | "physical"
  | "fire"
  | "ice"
  | "thunder"
  | "wind"
  | "quantum"
  | "imaginary";

export interface ElementMeta {
  label: string;
  /** Variable CSS definida en globals.css (US-10). Sirve en style y en clases arbitrarias. */
  color: string;
  /**
   * Color para TEXTO sobre fondos oscuros (hull, hull-2). Casi siempre igual a `color`.
   * Rayo (#a855f7) da 4.55:1 sobre hull y 4.15:1 sobre hull-2, o sea que no llega a AA (4.5:1);
   * mezclado al 80% con ivory (#b773f2) da 5.28:1 sobre hull-2.
   */
  text: string;
}

/** Orden en que se muestran los filtros. */
export const ELEMENT_ORDER: ElementId[] = [
  "physical",
  "fire",
  "ice",
  "thunder",
  "wind",
  "quantum",
  "imaginary",
];

export const ELEMENTS: Record<ElementId, ElementMeta> = {
  physical: {
    label: "Físico",
    color: "var(--color-el-physical)",
    text: "var(--color-el-physical)",
  },
  fire: { label: "Fuego", color: "var(--color-el-fire)", text: "var(--color-el-fire)" },
  ice: { label: "Hielo", color: "var(--color-el-ice)", text: "var(--color-el-ice)" },
  thunder: {
    label: "Rayo",
    color: "var(--color-el-thunder)",
    text: "color-mix(in srgb, var(--color-el-thunder) 80%, var(--color-ivory))",
  },
  wind: { label: "Viento", color: "var(--color-el-wind)", text: "var(--color-el-wind)" },
  quantum: {
    label: "Cuántico",
    color: "var(--color-el-quantum)",
    text: "var(--color-el-quantum)",
  },
  imaginary: {
    label: "Imaginario",
    color: "var(--color-el-imaginary)",
    text: "var(--color-el-imaginary)",
  },
};

/** Nombre interno del elemento en la API (StarRailRes) -> id de la pantalla. */
export const ELEMENT_FROM_API: Record<string, ElementId> = {
  Physical: "physical",
  Fire: "fire",
  Ice: "ice",
  Thunder: "thunder",
  Wind: "wind",
  Quantum: "quantum",
  Imaginary: "imaginary",
};

/** Ranura de una pieza de reliquia u ornamento (RelicType del juego). */
export type RelicSlot = "HEAD" | "HAND" | "BODY" | "FOOT" | "NECK" | "OBJECT";

/** Etiqueta en español de cada ranura de reliquia u ornamento. */
export const RELIC_SLOT_LABEL: Record<RelicSlot, string> = {
  HEAD: "Cabeza",
  HAND: "Manos",
  BODY: "Torso",
  FOOT: "Pies",
  NECK: "Esfera",
  OBJECT: "Cuerda",
};

export type Rarity = 3 | 4 | 5;

/** Clases por rareza: franja de la carta, color de las estrellas y barra de uso. */
export const RARITY_STYLE: Record<
  Rarity,
  { strip: string; star: string; bar: string; chip: string; border: string }
> = {
  5: {
    strip: "from-gold/80",
    star: "text-[#ffe7a6]",
    bar: "from-[#b8802a] to-gold",
    chip: "text-gold",
    border: "border-gold",
  },
  4: {
    strip: "from-amethyst/70",
    star: "text-[#e0d0ff]",
    bar: "from-[#6f4bc4] to-amethyst",
    chip: "text-amethyst",
    border: "border-amethyst",
  },
  3: {
    strip: "from-azure/70",
    star: "text-[#d4e6ff]",
    bar: "from-[#3f77c4] to-azure",
    chip: "text-azure",
    border: "border-azure",
  },
};
