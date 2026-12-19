import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RelicQueryDto {
  @IsOptional()
  @IsString({ message: 'name debe ser un texto' })
  @MaxLength(100, { message: 'name no puede superar los 100 caracteres' })
  name?: string;
}
