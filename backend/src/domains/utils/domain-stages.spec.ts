import type { FarmDomain } from './domain-parsers.js';
import {
  buildDomainStages,
  buildStageLevelIndex,
  indexFarmConfigs,
} from './domain-stages.js';

const domain = (
  id: number,
  levels: { worldLevel: number; itemIds: number[] }[],
): FarmDomain => ({
  id,
  farmType: 'COCOON',
  nameHashes: [],
  descHashes: [],
  levels,
  monsterIds: [],
});

describe('buildStageLevelIndex', () => {
  it('indexa StageID -> Level y descarta filas incompletas', () => {
    const levels = buildStageLevelIndex([
      { StageID: 1, Level: 16 },
      { StageID: 2 },
      { Level: 5 },
      null,
    ]);
    expect([...levels]).toEqual([[1, 16]]);
  });

  it('devuelve un mapa vacío si la entrada no es un array', () => {
    expect(buildStageLevelIndex({}).size).toBe(0);
  });
});

describe('indexFarmConfigs', () => {
  it('trata WorldLevel ausente como 0 y usa StageIDList o, si está vacía, StageID', () => {
    const index = indexFarmConfigs([
      { MappingInfoID: 1001, StageID: 10, StageIDList: [10, 11], StaminaCost: 10 },
      { MappingInfoID: 1001, WorldLevel: 1, StageID: 20, StageIDList: [], StaminaCost: 10 },
      { MappingInfoID: 1001, WorldLevel: 2 },
    ]);
    expect(index.get('1001:0')).toEqual({ staminaCost: 10, stageIds: [10, 11] });
    expect(index.get('1001:1')).toEqual({ staminaCost: 10, stageIds: [20] });
    expect(index.get('1001:2')).toEqual({ staminaCost: null, stageIds: [] });
  });

  it('combina varias fuentes e ignora las que no son array', () => {
    const index = indexFarmConfigs(
      [{ MappingInfoID: 1001, StageID: 1, StaminaCost: 10 }],
      [{ MappingInfoID: 1101, WorldLevel: 2, StageID: 2, StaminaCost: 30 }],
      null,
    );
    expect([...index.keys()].sort()).toEqual(['1001:0', '1101:2']);
  });
});

describe('buildDomainStages', () => {
  const stageLevels = new Map([
    [10, 16],
    [11, 18],
    [20, 32],
  ]);
  const configs = indexFarmConfigs([
    { MappingInfoID: 1001, StageID: 10, StageIDList: [10, 11], StaminaCost: 10 },
    { MappingInfoID: 1001, WorldLevel: 1, StageID: 20, StageIDList: [], StaminaCost: 10 },
    { MappingInfoID: 1001, WorldLevel: 2, StageID: 999, StaminaCost: 10 },
    { MappingInfoID: 1001, WorldLevel: 5, StageID: 20, StaminaCost: 10 },
  ]);

  it('numera las dificultades por WorldLevel con ítems y toma el nivel máximo de los stages', () => {
    const stages = buildDomainStages(
      domain(1001, [
        { worldLevel: 2, itemIds: [1] },
        { worldLevel: 0, itemIds: [1] },
        { worldLevel: 1, itemIds: [1] },
        { worldLevel: 5, itemIds: [] },
      ]),
      configs,
      stageLevels,
    );
    expect(stages).toEqual([
      { difficulty: 1, worldLevel: 0, enemyLevel: 18, staminaCost: 10 },
      { difficulty: 2, worldLevel: 1, enemyLevel: 32, staminaCost: 10 },
      // Stage desconocido: sin nivel de enemigo.
      { difficulty: 3, worldLevel: 2, enemyLevel: null, staminaCost: 10 },
    ]);
  });

  it('un WorldLevel sin fila de configuración da costo y nivel null', () => {
    const stages = buildDomainStages(
      domain(1001, [{ worldLevel: 3, itemIds: [1] }]),
      configs,
      stageLevels,
    );
    expect(stages).toEqual([
      { difficulty: 1, worldLevel: 3, enemyLevel: null, staminaCost: null },
    ]);
  });

  it('un dominio sin niveles con ítems no tiene dificultades', () => {
    expect(
      buildDomainStages(domain(1001, [{ worldLevel: 0, itemIds: [] }]), configs, stageLevels),
    ).toEqual([]);
  });
});
