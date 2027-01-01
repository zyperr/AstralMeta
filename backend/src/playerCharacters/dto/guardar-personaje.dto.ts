import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MaxInt4 } from '../../common/int4.js';
import { RELIC_SLOTS, type RelicSlot } from '../player-characters.constants.js';
import type {
  CuerpoBuild,
  CuerpoCono,
  CuerpoReliquia,
} from '../validar-build.js';

/** Tope de las listas del cuerpo: hay una traza por nodo del árbol y una pieza por ranura. */
const MAX_TRAZAS = 100;
const MAX_SUBSTATS = 6;

/** Entero sin ponerle límites del juego: esos los valida `validarBuild`, con su campo. */
const entero = (campo: string): PropertyDecorator[] => [
  IsInt({ message: `${campo} debe ser un número entero` }),
  Min(0, { message: `${campo} no puede ser negativo` }),
  Max(10_000, { message: `${campo} es demasiado grande` }),
];

/** Id del catálogo: entero positivo que entra en una columna `integer`. */
const idCatalogo = (campo: string): PropertyDecorator[] => [
  MaxInt4(
    `${campo} debe ser un entero menor o igual a 2147483647`,
    `${campo} debe ser un entero mayor o igual a 1`,
  ),
  IsInt({ message: `${campo} debe ser un entero mayor o igual a 1` }),
  Min(1, { message: `${campo} debe ser un entero mayor o igual a 1` }),
];

/** Fecha con hora, como `actualizadoEn` de la vista (`2027-01-10T12:00:00.000Z`). */
const FECHA_CON_HORA =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const MENSAJE_VERSION =
  'versionEsperada debe ser una fecha ISO 8601 con hora, o null';

const aplicar =
  (...decoradores: PropertyDecorator[]): PropertyDecorator =>
  (objetivo, clave) => {
    for (const decorador of decoradores) decorador(objetivo, clave);
  };

export class TrazaDto {
  @aplicar(...idCatalogo('pointId'))
  pointId: number;

  @aplicar(...entero('nivel de la traza'))
  nivel: number;
}

export class ConoDeLuzDto implements CuerpoCono {
  @aplicar(...idCatalogo('conoDeLuz.id'))
  id: number;

  @aplicar(...entero('conoDeLuz.nivel'))
  nivel: number;

  @IsOptional()
  @aplicar(...entero('conoDeLuz.ascension'))
  ascension?: number | null;

  @IsOptional()
  @aplicar(...entero('conoDeLuz.superposicion'))
  superposicion?: number;
}

export class SubstatDto {
  @aplicar(...idCatalogo('afijoId'))
  afijoId: number;

  @aplicar(...entero('cantidad'))
  cantidad: number;

  @aplicar(...entero('mejoras'))
  mejoras: number;
}

export class ReliquiaDto implements CuerpoReliquia {
  @IsIn(RELIC_SLOTS, {
    message: `ranura debe ser una de: ${RELIC_SLOTS.join(', ')}`,
  })
  ranura: RelicSlot;

  @aplicar(...idCatalogo('id de la reliquia'))
  id: number;

  @aplicar(...entero('nivel de la reliquia'))
  nivel: number;

  @aplicar(...idCatalogo('principal'))
  principal: number;

  @IsOptional()
  @IsArray({ message: 'substats debe ser una lista' })
  @ArrayMaxSize(MAX_SUBSTATS, {
    message: `substats admite hasta ${MAX_SUBSTATS} elementos`,
  })
  @IsObject({
    each: true,
    message: 'cada elemento de substats debe ser un objeto',
  })
  @ValidateNested({ each: true })
  @Type(() => SubstatDto)
  substats?: SubstatDto[];
}

/** Cuerpo del `PUT /player-characters/:characterId`: solo `nivel` es obligatorio (R28). */
export class GuardarPersonajeDto implements CuerpoBuild {
  /**
   * El `actualizadoEn` que leyó el editor, o `null` si todavía no estaba guardado. Si ya no
   * coincide, responde 409 `personaje_cambiado` sin escribir. Sin el campo, no se compara.
   */
  @IsOptional()
  @IsString({ message: MENSAJE_VERSION })
  @MaxLength(40, { message: MENSAJE_VERSION })
  @Matches(FECHA_CON_HORA, { message: MENSAJE_VERSION })
  @IsISO8601({ strict: true }, { message: MENSAJE_VERSION })
  versionEsperada?: string | null;

  @aplicar(...entero('nivel'))
  nivel: number;

  @IsOptional()
  @aplicar(...entero('ascension'))
  ascension?: number | null;

  @IsOptional()
  @aplicar(...entero('eidolon'))
  eidolon?: number | null;

  @IsOptional()
  @aplicar(...entero('mejoradoId'))
  mejoradoId?: number | null;

  @IsOptional()
  @aplicar(...idCatalogo('varianteId'))
  varianteId?: number;

  @IsOptional()
  @IsArray({ message: 'trazas debe ser una lista' })
  @ArrayMaxSize(MAX_TRAZAS, {
    message: `trazas admite hasta ${MAX_TRAZAS} elementos`,
  })
  @IsObject({
    each: true,
    message: 'cada elemento de trazas debe ser un objeto',
  })
  @ValidateNested({ each: true })
  @Type(() => TrazaDto)
  trazas?: TrazaDto[];

  @IsOptional()
  @IsObject({ message: 'conoDeLuz debe ser un objeto' })
  @ValidateNested()
  @Type(() => ConoDeLuzDto)
  conoDeLuz?: ConoDeLuzDto | null;

  @IsOptional()
  @IsArray({ message: 'reliquias debe ser una lista' })
  @ArrayMaxSize(RELIC_SLOTS.length, {
    message: `reliquias admite hasta ${RELIC_SLOTS.length} elementos`,
  })
  @IsObject({
    each: true,
    message: 'cada elemento de reliquias debe ser un objeto',
  })
  @ValidateNested({ each: true })
  @Type(() => ReliquiaDto)
  reliquias?: ReliquiaDto[];
}
