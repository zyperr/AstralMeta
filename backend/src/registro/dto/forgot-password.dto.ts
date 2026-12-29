import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../users/utils/normalize-email.js';

export class ForgotPasswordDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @MaxLength(254, { message: 'email no puede superar los 254 caracteres' })
  @IsEmail({}, { message: 'email debe ser un email válido' })
  email: string;
}
