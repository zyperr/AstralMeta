/** Línea de latón con rombo bajo los títulos (igual que PageHeader). */
export const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";

/** Título de sección (h2) con la línea de latón. */
export const H2 = `font-display text-2xl font-semibold pb-3 ${HEADING_RULE}`;

/** Panel plano de las listas de fuentes. */
export const PANEL = "border border-line bg-hull px-4 py-3";
