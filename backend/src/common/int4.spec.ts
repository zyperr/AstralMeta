import 'reflect-metadata';
import { BadRequestException, type Type } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ReplaceBuildsDto } from '../builds/dto/replace-builds.dto.js';
import { ReplaceTiersDto } from '../tiers/dto/replace-tiers.dto.js';
import { IdParamDto } from './dto/id-param.dto.js';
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
  overflow: string;
  notNumber: string[];
}[] = [
  {
    field: 'id',
    dto: IdParamDto,
    body: (id) => ({ id }),
    overflow: 'id debe ser un entero menor o igual a 2147483647',
    notNumber: ['id debe ser un entero mayor o igual a 1'],
  },
  {
    field: 'itemId',
    dto: ReplaceBuildsDto,
    body: (itemId) => ({
      builds: [{ kind: 'light_cone', itemId, priority: 'S', position: 1 }],
    }),
    overflow: 'itemId debe ser menor o igual a 2147483647',
    notNumber: [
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
    notNumber: [
      'characterId debe ser mayor o igual a 1',
      'characterId debe ser un número entero',
    ],
  },
];

describe.each(FIELDS)(
  'límite de int4 en $field',
  ({ dto, body, overflow, notNumber }) => {
    it('acepta 2147483647', async () => {
      await expect(messagesOf(dto, body(2147483647))).resolves.toEqual([]);
    });

    it('rechaza 2147483648 con un solo mensaje', async () => {
      await expect(messagesOf(dto, body(2147483648))).resolves.toEqual([
        overflow,
      ]);
    });

    it('no cambia los mensajes si no es un número', async () => {
      await expect(messagesOf(dto, body('abc'))).resolves.toEqual(notNumber);
    });
  },
);
