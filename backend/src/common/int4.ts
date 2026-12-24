import type { ValidationArguments } from 'class-validator';

/** Mayor valor de una columna `integer` de Postgres: por encima la consulta falla. */
export const MAX_INT4 = 2147483647;

/**
 * Mensaje para `@Max(MAX_INT4)`. `@Max` también falla con lo que no es un número: en ese caso
 * repite el mensaje de otro decorador (`otherwise`) y el pipe de validación quita el repetido,
 * así la respuesta no suma un error que no corresponde.
 */
export function int4Message(overflow: string, otherwise: string) {
  return ({ value }: ValidationArguments): string =>
    typeof value === 'number' && value > MAX_INT4 ? overflow : otherwise;
}
