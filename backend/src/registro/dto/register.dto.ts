import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../users/utils/normalize-email.js';

export class RegisterDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @MaxLength(254, { message: 'email no puede superar los 254 caracteres' })
  @IsEmail({}, { message: 'email debe ser un email válido' })
  email: string;

  // Las reglas de longitud (12 caracteres, 72 bytes) las aplica PasswordService.
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsNotEmpty({ message: 'password es obligatoria' })
  @IsString({ message: 'password debe ser un texto' })
  password: string;

  // El formato (R8, R9) lo valida el servicio, con el nombre ya normalizado.
  @MaxLength(64, { message: 'username no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsString({ message: 'username debe ser un texto' })
  username: string;
}
