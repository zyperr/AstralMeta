import 'reflect-metadata';
import { BadRequestException, type Type } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ReplaceBuildsDto } from '../builds/dto/replace-builds.dto.js';
import { ExpQueryDto } from '../progression/dto/exp-query.dto.js';
import { RelicSetParamDto } from '../relics/dto/relic-set-param.dto.js';
import { ReplaceTiersDto } from '../tiers/dto/replace-tiers.dto.js';
import { IdParamDto } from './dto/id-param.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import { createValidationPipe } from './validation.js';

const pipe = createValidationPipe();

async function messagesOf(
  metatype: Type<unknown>,
  body: unknown,
): Promise<string[]> {
  try {
    await pipe.transform(body, { type: 'body', metatype });
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { message: string[] }).message;
    }
    throw error;
  }
  return [];
}

const FIELDS: {
  field: string;
  dto: Type<unknown>;
  body: (value: unknown) => unknown;
  /** Llega como texto (query o param). */
  text?: boolean;
  overflow: string;
  negative: string[];
  decimal: string[];
  notNumber: string[];
  nullValue: string[];
}[] = [
  {
    field: 'id',
    dto: IdParamDto,
    body: (id) => ({ id }),
    text: true,
    overflow: 'id debe ser un entero menor o igual a 2147483647',
    negative: ['id debe ser un entero mayor o igual a 1'],
    decimal: ['id debe ser un entero mayor o igual a 1'],
    notNumber: ['id debe ser un entero mayor o igual a 1'],
    nullValue: ['id debe ser un entero mayor o igual a 1'],
  },
  {
    field: 'itemId',
    dto: ReplaceBuildsDto,
    body: (itemId) => ({
      builds: [{ kind: 'light_cone', itemId, priority: 'S', position: 1 }],
    }),
    overflow: 'itemId debe ser menor o igual a 2147483647',
    negative: ['itemId debe ser mayor o igual a 1'],
    decimal: ['itemId debe ser un número entero'],
    notNumber: [
      'itemId debe ser mayor o igual a 1',
      'itemId debe ser un número entero',
    ],
    nullValue: [
      'itemId debe ser mayor o igual a 1',
      'itemId debe ser un número entero',
    ],
  },
  {
    field: 'characterId',
    dto: ReplaceTiersDto,
    body: (characterId) => ({
      patch: '3.8',
      entries: [{ characterId, tier: 'S', position: 1 }],
    }),
    overflow: 'characterId debe ser menor o igual a 2147483647',
    negative: ['characterId debe ser mayor o igual a 1'],
    decimal: ['characterId debe ser un número entero'],
    notNumber: [
      'characterId debe ser mayor o igual a 1',
      'characterId debe ser un número entero',
    ],
    nullValue: [
      'characterId debe ser mayor o igual a 1',
      'characterId debe ser un número entero',
    ],
  },
  {
    field: 'page',
    dto: PaginationQueryDto,
    body: (page) => ({ page }),
    text: true,
    overflow: 'page debe ser un entero menor o igual a 2147483647',
    negative: ['page debe ser un entero mayor o igual a 1'],
    decimal: ['page debe ser un entero mayor o igual a 1'],
    notNumber: ['page debe ser un entero mayor o igual a 1'],
    nullValue: [],
  },
  {
    field: 'setId',
    dto: RelicSetParamDto,
    body: (setId) => ({ setId }),
    text: true,
    overflow: 'setId debe ser un entero menor o igual a 2147483647',
    negative: ['setId debe ser un entero mayor o igual a 1'],
    decimal: ['setId debe ser un entero mayor o igual a 1'],
    notNumber: ['setId debe ser un entero mayor o igual a 1'],
    nullValue: ['setId debe ser un entero mayor o igual a 1'],
  },
  {
    field: 'type',
    dto: ExpQueryDto,
    body: (type) => ({ type }),
    text: true,
    overflow: 'type debe ser un entero menor o igual a 2147483647',
    negative: ['type debe ser un entero mayor o igual a 1'],
    decimal: ['type debe ser un entero mayor o igual a 1'],
    notNumber: ['type debe ser un entero mayor o igual a 1'],
    nullValue: [],
  },
  {
    field: 'position de builds',
    dto: ReplaceBuildsDto,
    body: (position) => ({
      builds: [{ kind: 'light_cone', itemId: 1, priority: 'S', position }],
    }),
    overflow: 'position debe ser menor o igual a 2147483647',
    negative: ['position debe ser mayor o igual a 1'],
    decimal: ['position debe ser un número entero'],
    notNumber: [
      'position debe ser mayor o igual a 1',
      'position debe ser un número entero',
    ],
    nullValue: [
      'position debe ser mayor o igual a 1',
      'position debe ser un número entero',
    ],
  },
  {
    field: 'position de tiers',
    dto: ReplaceTiersDto,
    body: (position) => ({
      patch: '3.8',
      entries: [{ characterId: 1, tier: 'S', position }],
    }),
    overflow: 'position debe ser menor o igual a 2147483647',
    negative: ['position debe ser mayor o igual a 1'],
    decimal: ['position debe ser un número entero'],
    notNumber: [
      'position debe ser mayor o igual a 1',
      'position debe ser un número entero',
    ],
    nullValue: [
      'position debe ser mayor o igual a 1',
      'position debe ser un número entero',
    ],
  },
];

describe.each(FIELDS)(
  'límite de int4 en $field',
  ({ dto, body, overflow, negative, decimal, notNumber, nullValue }) => {
    it('acepta 2147483647', async () => {
      await expect(messagesOf(dto, body(2147483647))).resolves.toEqual([]);
    });

    it.each([2147483648, 1e20])(
      'rechaza %s con un solo mensaje',
      async (value) => {
        await expect(messagesOf(dto, body(value))).resolves.toEqual([overflow]);
      },
    );

    it('no cambia el mensaje de un negativo', async () => {
      await expect(messagesOf(dto, body(-1))).resolves.toEqual(negative);
    });

    it('no cambia el mensaje de un decimal', async () => {
      await expect(messagesOf(dto, body(1.5))).resolves.toEqual(decimal);
    });

    it('no cambia los mensajes si no es un número', async () => {
      await expect(messagesOf(dto, body('abc'))).resolves.toEqual(notNumber);
    });

    it('no cambia los mensajes con null', async () => {
      await expect(messagesOf(dto, body(null))).resolves.toEqual(nullValue);
    });
  },
);

describe.each(FIELDS.filter(({ text }) => text))(
  'límite de int4 en $field como texto',
  ({ dto, body, overflow }) => {
    it('acepta 2147483647', async () => {
      await expect(messagesOf(dto, body('2147483647'))).resolves.toEqual([]);
    });

    it.each(['2147483648', '1e20'])(
      'rechaza %s con un solo mensaje',
      async (value) => {
        await expect(messagesOf(dto, body(value))).resolves.toEqual([overflow]);
      },
    );
  },
);

describe.each([
  { field: 'page', dto: PaginationQueryDto },
  { field: 'type', dto: ExpQueryDto },
])('valor por defecto de $field', ({ field, dto }) => {
  it('usa 1 si falta', async () => {
    await expect(
      pipe.transform({}, { type: 'query', metatype: dto }),
    ).resolves.toMatchObject({ [field]: 1 });
  });
});
