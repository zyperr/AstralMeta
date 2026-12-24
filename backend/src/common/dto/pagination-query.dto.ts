import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { MaxInt4 } from '../int4.js';

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @MaxInt4(
    'page debe ser un entero menor o igual a 2147483647',
    'page debe ser un entero mayor o igual a 1',
  )
  @IsInt({ message: 'page debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'page debe ser un entero mayor o igual a 1' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un entero entre 1 y 500' })
  @Min(1, { message: 'limit debe ser un entero entre 1 y 500' })
  @Max(500, { message: 'limit debe ser un entero entre 1 y 500' })
  limit: number = 10;
}
