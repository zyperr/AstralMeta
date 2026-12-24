import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class RelicSetQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: 'name debe ser un texto' })
  @MaxLength(100, { message: 'name no puede superar los 100 caracteres' })
  name?: string;

  // Llega como 'true' o 'false' en la query; cualquier otro valor falla en @IsBoolean.
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean({ message: 'planar debe ser true o false' })
  planar?: boolean;
}
