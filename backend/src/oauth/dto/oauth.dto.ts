import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  OAUTH_PROVIDERS,
  type OAuthProvider,
} from '../../users/user.constants.js';

/** `confirmar`: volver a ingresar con el proveedor antes de borrar la cuenta (T6, R29). */
export const MODOS_OAUTH = ['ingresar', 'vincular', 'confirmar'] as const;
export type ModoOAuth = (typeof MODOS_OAUTH)[number];

export class ProviderParamDto {
  @IsIn(OAUTH_PROVIDERS, { message: 'provider debe ser google o discord' })
  provider: OAuthProvider;
}

export class StartOAuthDto {
  @IsIn(MODOS_OAUTH, {
    message: 'modo debe ser ingresar, vincular o confirmar',
  })
  modo: ModoOAuth;
}

// El formato del state y del vínculo lo revisa el servicio: cualquiera
// inválido recibe el mismo 400 `oauth_invalido`.
export class CallbackOAuthDto {
  @MaxLength(2048, { message: 'code no puede superar los 2048 caracteres' })
  @IsNotEmpty({ message: 'code es obligatorio' })
  @IsString({ message: 'code debe ser un texto' })
  code: string;

  @MaxLength(128, { message: 'state no puede superar los 128 caracteres' })
  @IsNotEmpty({ message: 'state es obligatorio' })
  @IsString({ message: 'state debe ser un texto' })
  state: string;

  @MaxLength(128, { message: 'vinculo no puede superar los 128 caracteres' })
  @IsNotEmpty({ message: 'vinculo es obligatorio' })
  @IsString({ message: 'vinculo debe ser un texto' })
  vinculo: string;
}

export class CompleteOAuthDto {
  @MaxLength(128, { message: 'pendiente no puede superar los 128 caracteres' })
  @IsNotEmpty({ message: 'pendiente es obligatorio' })
  @IsString({ message: 'pendiente debe ser un texto' })
  pendiente: string;

  // El formato (R8, R9) lo valida el servicio, con el nombre ya normalizado.
  @MaxLength(64, { message: 'username no puede superar los 64 caracteres' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsString({ message: 'username debe ser un texto' })
  username: string;
}
