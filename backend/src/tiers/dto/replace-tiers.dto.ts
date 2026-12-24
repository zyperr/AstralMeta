import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { int4Message, MAX_INT4 } from '../../common/int4.js';
import { IsPatch } from '../../common/patch.js';
import { TIER_RANKS } from '../tier.constants.js';
import type { TierRank } from '../tier.constants.js';

export class TierEntryDto {
  @Max(MAX_INT4, {
    message: int4Message(
      'characterId debe ser menor o igual a 2147483647',
      'characterId debe ser un número entero',
    ),
  })
  @IsInt({ message: 'characterId debe ser un número entero' })
  @Min(1, { message: 'characterId debe ser mayor o igual a 1' })
  characterId: number;

  @IsIn([...TIER_RANKS], {
    message: `tier debe ser uno de: ${TIER_RANKS.join(', ')}`,
  })
  tier: TierRank;

  @IsInt({ message: 'position debe ser un número entero' })
  @Min(1, { message: 'position debe ser mayor o igual a 1' })
  position: number;
}

export class ReplaceTiersDto {
  @IsPatch()
  patch: string;

  @IsArray({ message: 'entries debe ser una lista' })
  @ArrayMaxSize(300, { message: 'entries admite como máximo 300 elementos' })
  @ValidateNested({ each: true })
  @Type(() => TierEntryDto)
  entries: TierEntryDto[];
}
