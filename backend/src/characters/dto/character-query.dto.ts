import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class CharacterQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: 'name debe ser un texto' })
  @MaxLength(100, { message: 'name no puede superar los 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'element debe ser un texto' })
  @MaxLength(100, { message: 'element no puede superar los 100 caracteres' })
  element?: string;

  @IsOptional()
  @IsString({ message: 'path debe ser un texto' })
  @MaxLength(100, { message: 'path no puede superar los 100 caracteres' })
  path?: string;
}
