import 'reflect-metadata';
import { BadRequestException, type Type } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ReplaceBuildsDto } from '../builds/dto/replace-builds.dto.js';
import { ReplaceSummaryDto } from '../summaries/dto/replace-summary.dto.js';
import { ReplaceTiersDto } from '../tiers/dto/replace-tiers.dto.js';
import { createValidationPipe } from './validation.js';

const pipe = createValidationPipe();

const TOO_LONG = 'patch admite como máximo 10 caracteres';
const BAD_FORMAT = 'patch debe tener el formato 3.8';
const NOT_TEXT = 'patch debe ser un texto';

const DTOS: [string, Type<unknown>, object][] = [
  ['ReplaceTiersDto', ReplaceTiersDto, { entries: [] }],
  ['ReplaceSummaryDto', ReplaceSummaryDto, { pros: [], cons: [] }],
  ['ReplaceBuildsDto', ReplaceBuildsDto, { builds: [] }],
];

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

describe.each(DTOS)('patch en %s', (_name, dto, rest) => {
  const messages = (patch: unknown) => messagesOf(dto, { ...rest, patch });

  it.each(['3.8', '1234567.89'])('acepta %s', async (patch) => {
    await expect(messages(patch)).resolves.toEqual([]);
  });

  it('rechaza 11 caracteres', async () => {
    await expect(messages('12345678.90')).resolves.toEqual([TOO_LONG]);
  });

  it.each(['3', 'v3.8', '3.8.1', ''])(
    'rechaza el formato "%s"',
    async (patch) => {
      await expect(messages(patch)).resolves.toEqual([BAD_FORMAT]);
    },
  );

  it('rechaza lo que no es texto, con los mensajes en el orden de siempre', async () => {
    await expect(messages(3.8)).resolves.toEqual([
      TOO_LONG,
      BAD_FORMAT,
      NOT_TEXT,
    ]);
  });
});

describe('patch ausente o null', () => {
  it.each([
    ['ausente', {}],
    ['null', { patch: null }],
  ])('es válido en builds si está %s', async (_label, extra) => {
    await expect(
      messagesOf(ReplaceBuildsDto, { builds: [], ...extra }),
    ).resolves.toEqual([]);
  });

  it.each(DTOS.slice(0, 2))(
    'sigue siendo un error en %s',
    async (_name, dto, rest) => {
      for (const body of [rest, { ...rest, patch: null }]) {
        await expect(messagesOf(dto, body)).resolves.toEqual([
          TOO_LONG,
          BAD_FORMAT,
          NOT_TEXT,
        ]);
      }
    },
  );
});
