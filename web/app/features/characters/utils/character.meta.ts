import type { PathId } from "../../light-cones/interfaces/light-cone.interface";

export type ElementId =
  | "physical"
  | "fire"
  | "ice"
  | "thunder"
  | "wind"
  | "quantum"
  | "imaginary";

export type CharacterRarity = 4 | 5;

export interface ElementMeta {
  label: string;
  /** Variable CSS definida en globals.css (US-10). Sirve en style y en clases arbitrarias. */
  color: string;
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
  physical: { label: "Físico", color: "var(--color-el-physical)" },
  fire: { label: "Fuego", color: "var(--color-el-fire)" },
  ice: { label: "Hielo", color: "var(--color-el-ice)" },
  thunder: { label: "Rayo", color: "var(--color-el-thunder)" },
  wind: { label: "Viento", color: "var(--color-el-wind)" },
  quantum: { label: "Cuántico", color: "var(--color-el-quantum)" },
  imaginary: { label: "Imaginario", color: "var(--color-el-imaginary)" },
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
