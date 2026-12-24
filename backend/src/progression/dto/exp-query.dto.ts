import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { MaxInt4 } from '../../common/int4.js';

export class ExpQueryDto {
  @IsOptional()
  @Type(() => Number)
  @MaxInt4(
    'type debe ser un entero menor o igual a 2147483647',
    'type debe ser un entero mayor o igual a 1',
  )
  @IsInt({ message: 'type debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'type debe ser un entero mayor o igual a 1' })
  type: number = 1;
}
