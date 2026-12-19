import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class ItemsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: 'name debe ser un texto' })
  @MaxLength(100, { message: 'name no puede superar los 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'type debe ser un texto' })
  @MaxLength(100, { message: 'type no puede superar los 100 caracteres' })
  type?: string;
}
