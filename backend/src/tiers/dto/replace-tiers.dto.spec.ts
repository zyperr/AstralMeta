import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { createValidationPipe } from '../../common/validation.js';
import { ReplaceTiersDto } from './replace-tiers.dto.js';

const pipe = createValidationPipe();

async function messagesOf(body: unknown): Promise<string[]> {
  try {
    await pipe.transform(body, { type: 'body', metatype: ReplaceTiersDto });
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { message: string[] }).message;
    }
    throw error;
  }
  return [];
}

describe('ReplaceTiersDto.patch', () => {
  it.each(['3.8', '12345678.0'])('acepta %s', async (patch) => {
    await expect(messagesOf({ patch, entries: [] })).resolves.toEqual([]);
  });

  it('rechaza más de 10 caracteres, el largo de la columna', async () => {
    await expect(
      messagesOf({ patch: '123456789.0', entries: [] }),
    ).resolves.toEqual(['patch admite como máximo 10 caracteres']);
  });

  it('rechaza un formato distinto de N.N', async () => {
    await expect(messagesOf({ patch: '3', entries: [] })).resolves.toEqual([
      'patch debe tener el formato 3.8',
    ]);
  });
});
