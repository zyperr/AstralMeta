import type { PathId } from "../../../core/utils/game.meta";
import type { BuildKind, BuildPriority, MainStatSlot } from "./publish.interface";

/** Un cono o set recomendado. `icon` es la ruta relativa que devuelve la API. */
export interface BuildItem {
  id: number;
  name: string;
  icon: string;
  priority: BuildPriority;
  note: string;
}

/** Cada lista va ordenada S → A → B; dentro de una prioridad, en el orden elegido. */
export interface BuildDraft {
  patch: string;
  items: Record<BuildKind, BuildItem[]>;
  /** Por ranura, en orden de preferencia. */
  mainStats: Record<MainStatSlot, string[]>;
}

/** Lo que se puede agregar: conos (con su vía) y sets. */
export interface CatalogItem {
  id: number;
  name: string;
  icon: string;
  path: PathId | null;
}

export type BuildCatalog = Record<BuildKind, CatalogItem[]>;

/** Cómo se nombra lo de una sección en los textos: "conos de luz" / "cono de luz". */
export interface SectionNouns {
  plural: string;
  singular: string;
}
