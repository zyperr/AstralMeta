/** Anchors del árbol de habilidades ("PointNN") y los rangos que ocupan los rastros. */

export interface AnchorRange {
  from: number;
  to: number;
}

/** Rastros mayores: Point06..Point08. */
export const MAJOR_TRACE_RANGE: AnchorRange = { from: 6, to: 8 };

/** Rastros menores: Point09..Point18. */
export const MINOR_TRACE_RANGE: AnchorRange = { from: 9, to: 18 };

/** Número del anchor ("Point07" → 7); null si no tiene el formato esperado. */
export function anchorNumber(anchor: string): number | null {
  const match = /^Point(\d+)$/.exec(anchor);
  return match ? Number(match[1]) : null;
}

/** true si el número está dentro del rango, extremos incluidos. */
export function inRange(number: number, range: AnchorRange): boolean {
  return number >= range.from && number <= range.to;
}
