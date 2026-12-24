import { Max } from 'class-validator';

/** Mayor valor de una columna `integer` de Postgres: por encima la consulta falla. */
const MAX_INT4 = 2147483647;

/**
 * `@Max` del mayor `integer` de Postgres, con el mensaje `overflow`. `@Max` también falla con lo
 * que no es un número: en ese caso repite el mensaje de otro decorador (`otherwise`) y el pipe de
 * validación quita el repetido, así la respuesta no suma un error que no corresponde.
 */
export function MaxInt4(
  overflow: string,
  otherwise: string,
): PropertyDecorator {
  return Max(MAX_INT4, {
    message: ({ value }) =>
      typeof value === 'number' && value > MAX_INT4 ? overflow : otherwise,
  });
}
