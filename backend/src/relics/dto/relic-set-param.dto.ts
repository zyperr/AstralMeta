import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class RelicSetParamDto {
  @Type(() => Number)
  @IsInt({ message: 'setId debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'setId debe ser un entero mayor o igual a 1' })
  setId: number;
}
