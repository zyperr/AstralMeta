import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../users/utils/normalize-email.js';

export class ResetPasswordDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @MaxLength(254, { message: 'email no puede superar los 254 caracteres' })
  @IsEmail({}, { message: 'email debe ser un email válido' })
  email: string;

  // Sin exigir el formato acá: cualquier código inválido recibe el mismo 400.
  @MaxLength(32, { message: 'codigo no puede superar los 32 caracteres' })
  @IsNotEmpty({ message: 'codigo es obligatorio' })
  @IsString({ message: 'codigo debe ser un texto' })
  codigo: string;

  // Las reglas de longitud (12 caracteres, 72 bytes) las aplica PasswordService.
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsNotEmpty({ message: 'password es obligatoria' })
  @IsString({ message: 'password debe ser un texto' })
  password: string;
}
