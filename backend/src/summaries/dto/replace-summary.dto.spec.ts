import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { createValidationPipe } from '../../common/validation.js';
import { ReplaceSummaryDto } from './replace-summary.dto.js';

const pipe = createValidationPipe();
const valid = { pros: ['Mucho daño'], cons: ['Frágil'], patch: '3.8' };

function validate(body: unknown): Promise<ReplaceSummaryDto> {
  return pipe.transform(body, {
    type: 'body',
    metatype: ReplaceSummaryDto,
  }) as Promise<ReplaceSummaryDto>;
}

async function messagesOf(body: unknown): Promise<string[]> {
  try {
    await validate(body);
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { message: string[] }).message;
    }
    throw error;
  }
  return [];
}

describe.each(['pros', 'cons'] as const)('ReplaceSummaryDto.%s', (field) => {
  const withList = (list: unknown) => ({ ...valid, [field]: list });

  it('acepta una lista vacía y hasta 4 textos', async () => {
    await expect(messagesOf(withList([]))).resolves.toEqual([]);
    await expect(messagesOf(withList(['a', 'b', 'c', 'd']))).resolves.toEqual(
      [],
    );
  });

  it('rechaza 5 textos', async () => {
    await expect(
      messagesOf(withList(['a', 'b', 'c', 'd', 'e'])),
    ).resolves.toEqual([`${field} admite como máximo 4 elementos`]);
  });

  it('acepta 80 caracteres y rechaza 81', async () => {
    await expect(messagesOf(withList(['x'.repeat(80)]))).resolves.toEqual([]);
    await expect(messagesOf(withList(['x'.repeat(81)]))).resolves.toEqual([
      `${field} admite como máximo 80 caracteres por elemento`,
    ]);
  });

  it('recorta los espacios antes de validar', async () => {
    const result = await validate(
      withList(['  Mucho daño  ', `  ${'x'.repeat(80)}  `]),
    );
    expect(result[field]).toEqual(['Mucho daño', 'x'.repeat(80)]);
  });

  it('rechaza textos vacíos tras recortar', async () => {
    await expect(messagesOf(withList(['   ']))).resolves.toEqual([
      `${field} no admite textos vacíos`,
    ]);
  });

  it('rechaza repetidos sin distinguir mayúsculas ni espacios', async () => {
    await expect(
      messagesOf(withList(['Mucho daño', ' MUCHO DAÑO '])),
    ).resolves.toEqual([`${field} no puede repetir elementos`]);
  });

  it.each([
    ['un texto', 'Mucho daño'],
    ['un número', 3],
    ['un objeto', { a: 1 }],
    ['null', null],
    ['ausente', undefined],
  ])('rechaza si es %s en lugar de una lista', async (_label, value) => {
    await expect(messagesOf(withList(value))).resolves.toContain(
      `${field} debe ser una lista de textos`,
    );
  });

  it.each([
    ['números', [1, 2]],
    ['null', [null]],
    ['objetos', [{}]],
    ['listas', [['a']]],
  ])('rechaza elementos que son %s', async (_label, value) => {
    await expect(messagesOf(withList(value))).resolves.toContain(
      `${field} debe ser una lista de textos`,
    );
  });
});

describe('ReplaceSummaryDto', () => {
  it('permite el mismo texto en pros y en cons', async () => {
    await expect(
      messagesOf({ pros: ['Energía'], cons: ['Energía'], patch: '3.8' }),
    ).resolves.toEqual([]);
  });

  it('exige patch, también al vaciar', async () => {
    await expect(messagesOf({ pros: [], cons: [] })).resolves.toContain(
      'patch debe tener el formato 3.8',
    );
  });

  it.each(['3', 'v3.8', '3.8.1', ''])(
    'rechaza el patch mal formado "%s"',
    async (patch) => {
      await expect(messagesOf({ ...valid, patch })).resolves.toEqual([
        'patch debe tener el formato 3.8',
      ]);
    },
  );

  it('acepta un patch de 10 caracteres y rechaza uno de 11', async () => {
    await expect(
      messagesOf({ ...valid, patch: '1234567.89' }),
    ).resolves.toEqual([]);
    await expect(
      messagesOf({ ...valid, patch: '12345678.90' }),
    ).resolves.toEqual(['patch admite como máximo 10 caracteres']);
  });

  it('rechaza campos desconocidos', async () => {
    await expect(messagesOf({ ...valid, extra: 1 })).resolves.toEqual([
      'el parámetro extra no está permitido',
    ]);
  });
});
