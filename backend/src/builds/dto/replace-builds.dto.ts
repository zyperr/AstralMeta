import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MaxInt4 } from '../../common/int4.js';
import { IsPatch } from '../../common/patch.js';
import {
  BUILD_KINDS,
  BUILD_PRIORITIES,
  MAX_MAIN_STAT_OPTIONS,
} from '../builds.constants.js';
import type { BuildKind, BuildPriority } from '../builds.constants.js';

export class BuildEntryDto {
  @IsIn([...BUILD_KINDS], {
    message: `kind debe ser uno de: ${BUILD_KINDS.join(', ')}`,
  })
  kind: BuildKind;

  @MaxInt4(
    'itemId debe ser menor o igual a 2147483647',
    'itemId debe ser un número entero',
  )
  @IsInt({ message: 'itemId debe ser un número entero' })
  @Min(1, { message: 'itemId debe ser mayor o igual a 1' })
  itemId: number;

  @IsIn([...BUILD_PRIORITIES], {
    message: `priority debe ser una de: ${BUILD_PRIORITIES.join(', ')}`,
  })
  priority: BuildPriority;

  @MaxInt4(
    'position debe ser menor o igual a 2147483647',
    'position debe ser un número entero',
  )
  @IsInt({ message: 'position debe ser un número entero' })
  @Min(1, { message: 'position debe ser mayor o igual a 1' })
  position: number;

  @IsOptional()
  @IsString({ message: 'note debe ser un texto' })
  @MaxLength(280, { message: 'note admite como máximo 280 caracteres' })
  note?: string;
}

/** Un texto suelto se toma como una lista de una opción; null y undefined quedan como están. */
function wrapSingle({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? [value] : value;
}

/**
 * Principales elegidas por ranura, en orden de preferencia (texto suelto o lista, hasta 3);
 * lista vacía = sin recomendación. Cabeza y manos no se cargan (siempre son PV y ATQ planos).
 */
export class MainStatsDto {
  @IsOptional()
  @Transform(wrapSingle)
  @IsArray({
    message: 'mainStats.BODY debe ser un texto o una lista de textos',
  })
  @ArrayMaxSize(MAX_MAIN_STAT_OPTIONS, {
    message: 'mainStats.BODY admite como máximo 3 estadísticas',
  })
  @ArrayUnique({ message: 'mainStats.BODY no puede repetir estadísticas' })
  @IsString({
    each: true,
    message: 'mainStats.BODY debe ser un texto o una lista de textos',
  })
  @MaxLength(60, {
    each: true,
    message: 'mainStats.BODY admite como máximo 60 caracteres por estadística',
  })
  BODY?: string[];

  @IsOptional()
  @Transform(wrapSingle)
  @IsArray({
    message: 'mainStats.FOOT debe ser un texto o una lista de textos',
  })
  @ArrayMaxSize(MAX_MAIN_STAT_OPTIONS, {
    message: 'mainStats.FOOT admite como máximo 3 estadísticas',
  })
  @ArrayUnique({ message: 'mainStats.FOOT no puede repetir estadísticas' })
  @IsString({
    each: true,
    message: 'mainStats.FOOT debe ser un texto o una lista de textos',
  })
  @MaxLength(60, {
    each: true,
    message: 'mainStats.FOOT admite como máximo 60 caracteres por estadística',
  })
  FOOT?: string[];

  @IsOptional()
  @Transform(wrapSingle)
  @IsArray({
    message: 'mainStats.NECK debe ser un texto o una lista de textos',
  })
  @ArrayMaxSize(MAX_MAIN_STAT_OPTIONS, {
    message: 'mainStats.NECK admite como máximo 3 estadísticas',
  })
  @ArrayUnique({ message: 'mainStats.NECK no puede repetir estadísticas' })
  @IsString({
    each: true,
    message: 'mainStats.NECK debe ser un texto o una lista de textos',
  })
  @MaxLength(60, {
    each: true,
    message: 'mainStats.NECK admite como máximo 60 caracteres por estadística',
  })
  NECK?: string[];

  @IsOptional()
  @Transform(wrapSingle)
  @IsArray({
    message: 'mainStats.OBJECT debe ser un texto o una lista de textos',
  })
  @ArrayMaxSize(MAX_MAIN_STAT_OPTIONS, {
    message: 'mainStats.OBJECT admite como máximo 3 estadísticas',
  })
  @ArrayUnique({ message: 'mainStats.OBJECT no puede repetir estadísticas' })
  @IsString({
    each: true,
    message: 'mainStats.OBJECT debe ser un texto o una lista de textos',
  })
  @MaxLength(60, {
    each: true,
    message:
      'mainStats.OBJECT admite como máximo 60 caracteres por estadística',
  })
  OBJECT?: string[];
}

export class ReplaceBuildsDto {
  @IsArray({ message: 'builds debe ser una lista' })
  @ArrayMaxSize(30, { message: 'builds admite como máximo 30 elementos' })
  @ValidateNested({ each: true })
  @Type(() => BuildEntryDto)
  builds: BuildEntryDto[];

  @IsOptional()
  @IsObject({ message: 'mainStats debe ser un objeto' })
  @ValidateNested()
  @Type(() => MainStatsDto)
  mainStats?: MainStatsDto;

  /** Parche en el que se escribió la build; sin él queda sin parche. */
  @IsOptional()
  @IsPatch()
  patch?: string;
}
