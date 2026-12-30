import { mainStatShortLabel } from "../../../core/utils/stat-labels";

/** Espacio duro: evita que el "%" quede solo al cortar la línea (igual que el resto de la app). */
const NBSP = "\u00a0";

const ONE_DECIMAL = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const INTEGER = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

/** Tolerancia al error de coma flotante (0.29 × 100 = 28.999999999999996). */
const EPSILON = 1e-6;

/** Corta los decimales sin redondear hacia arriba, como los muestra el juego. */
export function truncateTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.floor(value * factor + EPSILON) / factor;
}

interface StatValue {
  property: string | null;
  value: number | null;
  isPercent: boolean | null;
}

/**
 * Valor de un stat como el juego: enteros para PV, ATQ y DEF, un decimal para VEL y los porcentajes,
 * siempre truncado. 0.06156 → "6,1 %". Sin valor devuelve null: nunca se inventa un número.
 */
export function formatStatValue({ property, value, isPercent }: StatValue): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (isPercent) return `${ONE_DECIMAL.format(truncateTo(value * 100, 1))}${NBSP}%`;
  if (property === "SpeedDelta") return ONE_DECIMAL.format(truncateTo(value, 1));
  return INTEGER.format(truncateTo(value, 0));
}

/** Nombre corto del stat ("Prob. CRIT"); el del catálogo si no se conoce; null si no hay ninguno. */
export function statLabel({ property, name }: { property: string | null; name: string | null }): string | null {
  if (property === null) return name;
  if (name === null) return mainStatShortLabel(property, "") || null;
  return mainStatShortLabel(property, name);
}
