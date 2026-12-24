import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PATCH_MESSAGE, PATCH_PATTERN } from '../../common/patch.js';
import { TIER_RANKS } from '../tier.constants.js';
import type { TierRank } from '../tier.constants.js';

export class TierEntryDto {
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
  @IsString({ message: 'patch debe ser un texto' })
  @Matches(PATCH_PATTERN, { message: PATCH_MESSAGE })
  @MaxLength(10, { message: 'patch admite como máximo 10 caracteres' })
  patch: string;

  @IsArray({ message: 'entries debe ser una lista' })
  @ArrayMaxSize(300, { message: 'entries admite como máximo 300 elementos' })
  @ValidateNested({ each: true })
  @Type(() => TierEntryDto)
  entries: TierEntryDto[];
}
