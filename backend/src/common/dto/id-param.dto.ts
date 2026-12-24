import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { int4Message, MAX_INT4 } from '../int4.js';

export class IdParamDto {
  @Type(() => Number)
  @Max(MAX_INT4, {
    message: int4Message(
      'id debe ser un entero menor o igual a 2147483647',
      'id debe ser un entero mayor o igual a 1',
    ),
  })
  @IsInt({ message: 'id debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'id debe ser un entero mayor o igual a 1' })
  id: number;
}
