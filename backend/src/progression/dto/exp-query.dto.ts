import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class ExpQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'type debe ser un entero mayor o igual a 1' })
  @Min(1, { message: 'type debe ser un entero mayor o igual a 1' })
  type: number = 1;
}
