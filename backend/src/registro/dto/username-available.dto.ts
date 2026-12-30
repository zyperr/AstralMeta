import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UsernameAvailableQueryDto {
  @MaxLength(64, { message: 'u no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'u es obligatorio' })
  @IsString({ message: 'u debe ser un texto' })
  u: string;
}
