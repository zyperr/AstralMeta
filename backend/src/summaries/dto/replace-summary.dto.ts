import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PATCH_MESSAGE, PATCH_PATTERN } from '../../common/patch.js';
import {
  MAX_SUMMARY_POINT_LENGTH,
  MAX_SUMMARY_POINTS,
} from '../summaries.constants.js';

/** Recorta los textos de la lista; lo que no es lista o texto queda igual para que lo rechace la validación. */
function trimItems({ value }: { value: unknown }): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item: unknown) =>
    typeof item === 'string' ? item.trim() : item,
  );
}

/** Compara sin distinguir mayúsculas; los elementos que no son texto se comparan tal cual. */
function caseInsensitive(item: unknown): unknown {
  return typeof item === 'string' ? item.toLowerCase() : item;
}

/** Reglas comunes de las listas `pros` y `cons`. */
function IsSummaryList(field: 'pros' | 'cons'): PropertyDecorator {
  const decorators = [
    Transform(trimItems),
    IsArray({ message: `${field} debe ser una lista de textos` }),
    ArrayMaxSize(MAX_SUMMARY_POINTS, {
      message: `${field} admite como máximo ${MAX_SUMMARY_POINTS} elementos`,
    }),
    ArrayUnique(caseInsensitive, {
      message: `${field} no puede repetir elementos`,
    }),
    IsString({ each: true, message: `${field} debe ser una lista de textos` }),
    IsNotEmpty({ each: true, message: `${field} no admite textos vacíos` }),
    MaxLength(MAX_SUMMARY_POINT_LENGTH, {
      each: true,
      message: `${field} admite como máximo ${MAX_SUMMARY_POINT_LENGTH} caracteres por elemento`,
    }),
  ];
  return (target, propertyKey) => {
    for (const decorate of decorators) decorate(target, propertyKey);
  };
}

export class ReplaceSummaryDto {
  @IsSummaryList('pros')
  pros: string[];

  @IsSummaryList('cons')
  cons: string[];

  @IsString({ message: 'patch debe ser un texto' })
  @Matches(PATCH_PATTERN, { message: PATCH_MESSAGE })
  @MaxLength(10, { message: 'patch admite como máximo 10 caracteres' })
  patch: string;
}
