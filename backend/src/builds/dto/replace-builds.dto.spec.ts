import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { createValidationPipe } from '../../common/validation.js';
import { ReplaceBuildsDto } from './replace-builds.dto.js';

const pipe = createValidationPipe();
const build = { kind: 'light_cone', itemId: 23001, priority: 'S', position: 1 };

function validate(body: unknown) {
  return pipe.transform(body, { type: 'body', metatype: ReplaceBuildsDto });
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

describe('ReplaceBuildsDto.mainStats', () => {
  it('acepta el body sin mainStats y con las cuatro ranuras elegibles', async () => {
    await expect(validate({ builds: [build] })).resolves.toBeDefined();
    await expect(
      validate({
        builds: [build],
        mainStats: {
          BODY: 'CriticalChanceBase',
          FOOT: 'SpeedDelta',
          NECK: 'QuantumAddedRatio',
          OBJECT: 'AttackAddedRatio',
        },
      }),
    ).resolves.toBeDefined();
  });

  it('envuelve un texto suelto en una lista de una opción', async () => {
    const result = (await validate({
      builds: [build],
      mainStats: { BODY: 'CriticalChanceBase', FOOT: ['SpeedDelta'] },
    })) as ReplaceBuildsDto;
    expect(result.mainStats?.BODY).toEqual(['CriticalChanceBase']);
    expect(result.mainStats?.FOOT).toEqual(['SpeedDelta']);
  });

  it('acepta hasta 3 opciones por ranura y conserva el orden', async () => {
    const result = (await validate({
      builds: [build],
      mainStats: {
        BODY: ['CriticalDamageBase', 'CriticalChanceBase', 'AttackAddedRatio'],
      },
    })) as ReplaceBuildsDto;
    expect(result.mainStats?.BODY).toEqual([
      'CriticalDamageBase',
      'CriticalChanceBase',
      'AttackAddedRatio',
    ]);
  });

  it('acepta una lista vacía (sin recomendación) y null', async () => {
    const result = (await validate({
      builds: [build],
      mainStats: { BODY: [], FOOT: null },
    })) as ReplaceBuildsDto;
    expect(result.mainStats?.BODY).toEqual([]);
  });

  it('rechaza más de 3 opciones', async () => {
    expect(
      await messagesOf({
        builds: [build],
        mainStats: { BODY: ['a', 'b', 'c', 'd'] },
      }),
    ).toEqual(['mainStats.BODY admite como máximo 3 estadísticas']);
  });

  it('rechaza opciones repetidas', async () => {
    expect(
      await messagesOf({
        builds: [build],
        mainStats: { NECK: ['QuantumAddedRatio', 'QuantumAddedRatio'] },
      }),
    ).toEqual(['mainStats.NECK no puede repetir estadísticas']);
  });

  it('rechaza HEAD y HAND con 400', async () => {
    expect(
      await messagesOf({ builds: [build], mainStats: { HEAD: 'HPDelta' } }),
    ).toEqual(['el parámetro mainStats.HEAD no está permitido']);
    expect(
      await messagesOf({ builds: [build], mainStats: { HAND: 'AttackDelta' } }),
    ).toEqual(['el parámetro mainStats.HAND no está permitido']);
  });

  it('rechaza valores que no son texto o son demasiado largos', async () => {
    expect(
      await messagesOf({ builds: [build], mainStats: { BODY: 5 } }),
    ).toContain('mainStats.BODY debe ser un texto o una lista de textos');
    expect(
      await messagesOf({ builds: [build], mainStats: { BODY: ['a', 5] } }),
    ).toContain('mainStats.BODY debe ser un texto o una lista de textos');
    expect(
      await messagesOf({
        builds: [build],
        mainStats: { OBJECT: 'x'.repeat(61) },
      }),
    ).toEqual([
      'mainStats.OBJECT admite como máximo 60 caracteres por estadística',
    ]);
  });

  it('rechaza un mainStats que no es un objeto', async () => {
    expect(await messagesOf({ builds: [build], mainStats: 'x' })).toContain(
      'mainStats debe ser un objeto',
    );
  });
});
