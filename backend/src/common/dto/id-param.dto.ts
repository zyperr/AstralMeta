import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class IdParamDto {
  @Type(() => Number)
  @IsInt({ message: 'id debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'id debe ser un entero mayor o igual a 1' })
  id: number;
}
