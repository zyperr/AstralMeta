import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { MaxInt4 } from '../int4.js';

export class IdParamDto {
  @Type(() => Number)
  @MaxInt4(
    'id debe ser un entero menor o igual a 2147483647',
    'id debe ser un entero mayor o igual a 1',
  )
  @IsInt({ message: 'id debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'id debe ser un entero mayor o igual a 1' })
  id: number;
}
