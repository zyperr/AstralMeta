import { IsString, Matches, MaxLength } from 'class-validator';

/** Largo máximo del parche: el de las columnas `patch`. */
export const MAX_PATCH_LENGTH = 10;

/** Formato de los parches del juego (p. ej. 3.8). */
const PATCH_PATTERN = /^\d+\.\d+$/;

/** Regla completa del parche en un DTO: texto, formato N.N y largo máximo. */
export function IsPatch(): PropertyDecorator {
  // Del último al primero, como aplica TypeScript los decoradores apilados:
  // de este orden depende el de los mensajes en la respuesta 400.
  const decorators = [
    MaxLength(MAX_PATCH_LENGTH, {
      message: `patch admite como máximo ${MAX_PATCH_LENGTH} caracteres`,
    }),
    Matches(PATCH_PATTERN, { message: 'patch debe tener el formato 3.8' }),
    IsString({ message: 'patch debe ser un texto' }),
  ];
  return (target, propertyKey) => {
    for (const decorate of decorators) decorate(target, propertyKey);
  };
}
