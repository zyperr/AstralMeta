import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// El formato del nombre (R8, R9) lo valida el servicio, ya normalizado.
export class CambiarUsernameDto {
  @MaxLength(64, { message: 'username no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsString({ message: 'username debe ser un texto' })
  username: string;
}

/** Con contraseña se manda `actual`; sin contraseña, el `codigo` del email (R28). */
export class CambiarContrasenaDto {
  // Sin mínimo ni recorte: se compara, no se crea.
  @IsOptional()
  @MaxLength(256, { message: 'actual no puede superar los 256 caracteres' })
  @IsString({ message: 'actual debe ser un texto' })
  actual?: string;

  @IsOptional()
  @MaxLength(16, { message: 'codigo no puede superar los 16 caracteres' })
  @IsString({ message: 'codigo debe ser un texto' })
  codigo?: string;

  // Las reglas de longitud y composición las aplica PasswordService.
  @MaxLength(256, { message: 'nueva no puede superar los 256 caracteres' })
  @IsNotEmpty({ message: 'nueva es obligatoria' })
  @IsString({ message: 'nueva debe ser un texto' })
  nueva: string;
}

/** R29: el nombre de usuario escrito y la contraseña si la cuenta tiene una. */
export class BorrarCuentaDto {
  @MaxLength(64, { message: 'username no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsString({ message: 'username debe ser un texto' })
  username: string;

  @IsOptional()
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsString({ message: 'password debe ser un texto' })
  password?: string;
}

/** B-004: la contraseña con la que esta sesión confirma que es la dueña. */
export class ConfirmarIdentidadDto {
  @IsOptional()
  @MaxLength(256, { message: 'password no puede superar los 256 caracteres' })
  @IsString({ message: 'password debe ser un texto' })
  password?: string;
}
