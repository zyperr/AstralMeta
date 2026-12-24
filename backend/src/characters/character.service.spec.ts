import { describe, expect, it, vi } from 'vitest';
import { CharacterService } from './character.service.js';

function characterService(summary: object | null) {
  const character = { id: 1102, promotions: [], skill_trees: [] };
  const builds = { patch: '3.8', light_cones: [], relic_sets: [] };
  const characterRepo = { findOne: vi.fn().mockResolvedValue(character) };
  const itemsRepo = { find: vi.fn() };
  const buildsService = {
    getForCharacter: vi.fn().mockResolvedValue(builds),
  };
  const summariesService = {
    getForCharacter: vi.fn().mockResolvedValue(summary),
  };
  const service = new CharacterService(
    characterRepo as never,
    itemsRepo as never,
    {} as never,
    {} as never,
    {} as never,
    buildsService as never,
    summariesService as never,
  );
  return { service, character, builds, buildsService, summariesService };
}

describe('CharacterService.getById', () => {
  it('devuelve summary y builds tal como los entregan sus servicios', async () => {
    const summary = {
      pros: ['Mucho daño'],
      cons: ['Frágil'],
      patch: '3.8',
      updated_at: new Date('2026-12-24T00:00:00Z'),
    };
    const { service, character, builds, buildsService, summariesService } =
      characterService(summary);

    const result = await service.getById(1102);

    expect(result.summary).toBe(summary);
    expect(result.builds).toBe(builds);
    expect(buildsService.getForCharacter).toHaveBeenCalledWith(character);
    expect(summariesService.getForCharacter).toHaveBeenCalledWith(1102);
  });

  it('devuelve summary null si el personaje no tiene resumen', async () => {
    const { service } = characterService(null);

    const result = await service.getById(1102);

    expect(result).toHaveProperty('summary', null);
  });
});
