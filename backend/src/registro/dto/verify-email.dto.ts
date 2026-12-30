import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../users/utils/normalize-email.js';

export class VerifyEmailDto {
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

  // La contraseña vigente de la cuenta pendiente (R7). Sin reglas de longitud:
  // acá solo se compara.
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsNotEmpty({ message: 'password es obligatoria' })
  @IsString({ message: 'password debe ser un texto' })
  password: string;

  // El nombre elegido: se reserva recién acá (R6). El formato lo valida el servicio.
  @MaxLength(64, { message: 'username no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsString({ message: 'username debe ser un texto' })
  username: string;
}
