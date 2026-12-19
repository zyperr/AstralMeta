import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class MaterialsQueryDto extends PaginationQueryDto {
  // Lista separada por comas; el servicio la valida contra PROGRESSION_SUBTYPES.
  @IsOptional()
  @IsString({ message: 'subType debe ser un texto' })
  @MaxLength(200, { message: 'subType no puede superar los 200 caracteres' })
  subType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'rarity debe ser un entero entre 1 y 5' })
  @Min(1, { message: 'rarity debe ser un entero entre 1 y 5' })
  @Max(5, { message: 'rarity debe ser un entero entre 1 y 5' })
  rarity?: number;

  @IsOptional()
  @IsString({ message: 'name debe ser un texto' })
  @MaxLength(100, { message: 'name no puede superar los 100 caracteres' })
  name?: string;
}
