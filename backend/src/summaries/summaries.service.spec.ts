import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SummariesService } from './summaries.service.js';

const row = {
  character_id: 1102,
  pros: ['Mucho daño'],
  cons: ['Frágil'],
  patch: '3.8',
  updated_at: new Date('2026-12-24T00:00:00.000Z'),
};

const view = {
  pros: row.pros,
  cons: row.cons,
  patch: row.patch,
  updated_at: row.updated_at,
};

function buildService(
  options: { characterExists?: boolean; stored?: object | null } = {},
) {
  const { characterExists = true, stored = row } = options;
  const summaryRepo = {
    findOne: vi.fn().mockResolvedValue(stored),
    upsert: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  const characterRepo = {
    exists: vi.fn().mockResolvedValue(characterExists),
  };
  const service = new SummariesService(
    summaryRepo as never,
    characterRepo as never,
  );
  return { service, summaryRepo, characterRepo };
}

describe('SummariesService.getForCharacter', () => {
  it('devuelve solo pros, cons, patch y updated_at', async () => {
    const { service, summaryRepo } = buildService();

    await expect(service.getForCharacter(1102)).resolves.toStrictEqual(view);
    expect(summaryRepo.findOne).toHaveBeenCalledWith({
      where: { character_id: 1102 },
    });
  });

  it('devuelve null si el personaje no tiene resumen', async () => {
    const { service } = buildService({ stored: null });

    await expect(service.getForCharacter(1102)).resolves.toBeNull();
  });
});

describe('SummariesService.replaceForCharacter', () => {
  const dto = { pros: ['Mucho daño'], cons: ['Frágil'], patch: '3.8' };

  it('lanza 404 si el personaje no existe y no escribe nada', async () => {
    const { service, summaryRepo } = buildService({ characterExists: false });

    const call = service.replaceForCharacter(9999, dto);

    await expect(call).rejects.toThrow(NotFoundException);
    await expect(call).rejects.toThrow(
      'No se encontró ningún personaje con el ID 9999',
    );
    expect(summaryRepo.upsert).not.toHaveBeenCalled();
    expect(summaryRepo.delete).not.toHaveBeenCalled();
  });

  it('hace upsert por character_id y devuelve lo releído', async () => {
    const { service, summaryRepo } = buildService();

    await expect(service.replaceForCharacter(1102, dto)).resolves.toStrictEqual(
      view,
    );
    expect(summaryRepo.upsert).toHaveBeenCalledWith(
      { character_id: 1102, ...dto },
      ['character_id'],
    );
    expect(summaryRepo.delete).not.toHaveBeenCalled();
    expect(summaryRepo.upsert.mock.invocationCallOrder[0]).toBeLessThan(
      summaryRepo.findOne.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['solo pros', { pros: ['a'], cons: [], patch: '3.8' }],
    ['solo cons', { pros: [], cons: ['a'], patch: '3.8' }],
  ])('guarda con %s', async (_label, partial) => {
    const { service, summaryRepo } = buildService();

    await service.replaceForCharacter(1102, partial);

    expect(summaryRepo.upsert).toHaveBeenCalledTimes(1);
    expect(summaryRepo.delete).not.toHaveBeenCalled();
  });

  it('borra la fila y devuelve null si pros y cons vienen vacíos', async () => {
    const { service, summaryRepo } = buildService();

    await expect(
      service.replaceForCharacter(1102, { pros: [], cons: [], patch: '3.8' }),
    ).resolves.toBeNull();
    expect(summaryRepo.delete).toHaveBeenCalledWith({ character_id: 1102 });
    expect(summaryRepo.upsert).not.toHaveBeenCalled();
  });
});
