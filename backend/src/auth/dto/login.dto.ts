import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { normalizeEmail } from '../../users/utils/normalize-email.js';

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @MaxLength(254, { message: 'email no puede superar los 254 caracteres' })
  @IsEmail({}, { message: 'email debe ser un email válido' })
  email: string;

  // Sin mínimo ni recorte: acá no se crea la contraseña, solo se compara.
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsNotEmpty({ message: 'password es obligatoria' })
  @IsString({ message: 'password debe ser un texto' })
  password: string;

  // "Recordarme" (R20): la sesión dura 30 días, salvo para un admin (R38).
  @IsOptional()
  @IsBoolean({ message: 'recordar debe ser verdadero o falso' })
  recordar?: boolean;
}
