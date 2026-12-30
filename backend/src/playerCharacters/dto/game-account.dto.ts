import { Type } from 'class-transformer';
import { IsInt, IsString, Matches, Min } from 'class-validator';
import { MaxInt4 } from '../../common/int4.js';
import { MENSAJES } from '../game-account.constants.js';

export class LinkUidDto {
  @IsString({ message: MENSAJES.uidInvalido })
  @Matches(/^[1-9][0-9]{8}$/, { message: MENSAJES.uidInvalido })
  uid: string;
}

const MENSAJE_ID = 'characterId debe ser un entero mayor o igual a 1';

export class CharacterIdParamDto {
  @Type(() => Number)
  @MaxInt4(
    'characterId debe ser un entero menor o igual a 2147483647',
    MENSAJE_ID,
  )
  @IsInt({ message: MENSAJE_ID })
  @Min(1, { message: MENSAJE_ID })
  characterId: number;
}
