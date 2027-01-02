/**
 * Reglas del campo numérico de nivel (L12): se aplica con Enter o al salir, nunca a medio escribir;
 * fuera de rango se ajusta al límite; vacío o sin dígitos vuelve al valor anterior.
 */

/** Lo que vale lo escrito: un entero dentro del rango, o null si no hay un número (vuelve al valor anterior). */
export function parseLevelText(text: string, min: number, max: number): number | null {
  const digits = text.replace(/\D/g, "");
  if (digits === "") return null;
  return Math.min(max, Math.max(min, Number(digits)));
}

/** El valor al que suma o resta un toque de + o −: lo escrito si todavía no se aplicó, no el valor viejo. */
export function stepLevel(text: string, current: number, delta: number, min: number, max: number): number {
  const base = parseLevelText(text, min, max) ?? current;
  return Math.min(max, Math.max(min, base + delta));
}

/** Como `stepLevel`, pero null si el toque no cambia nada (ya está en el mínimo o el máximo): frena la repetición al mantener apretado. */
export function stepLevelTo(text: string, current: number, delta: number, min: number, max: number): number | null {
  const next = stepLevel(text, current, delta, min, max);
  return next === current ? null : next;
}
