import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { MaxInt4 } from '../../common/int4.js';

export class RelicSetParamDto {
  @Type(() => Number)
  @MaxInt4(
    'setId debe ser un entero menor o igual a 2147483647',
    'setId debe ser un entero mayor o igual a 1',
  )
  @IsInt({ message: 'setId debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'setId debe ser un entero mayor o igual a 1' })
  setId: number;
}
