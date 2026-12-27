import { BadRequestException, NotFoundException } from '@nestjs/common';
import { In } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { BuildsService } from './builds.service.js';
import { CharacterBuild } from './character-build.entity.js';
import { CharacterMainStat } from './character-main-stat.entity.js';

const seelePromotion = {
  ascension_level: 6,
  hp_base: 430.848,
  hp_step: 6.336,
  atk_base: 296.208,
  atk_step: 4.356,
  def_base: 168.3,
  def_step: 2.475,
  spd_base: 115,
  spd_step: 0,
};

const seele = { id: 1102, element: 'Quantum', promotions: [seelePromotion] };

function buildService(
  options: {
    characterExists?: boolean;
    coneIds?: number[];
    sets?: { id: number; is_planar: boolean }[];
    relics?: object[];
    affixes?: object[];
  } = {},
) {
  const {
    characterExists = true,
    coneIds = [],
    sets = [],
    relics = [],
    affixes = [],
  } = options;
  const buildRepo = { find: vi.fn().mockResolvedValue([]) };
  const characterRepo = {
    exists: vi.fn().mockResolvedValue(characterExists),
    findOne: vi.fn().mockResolvedValue(seele),
  };
  const lightConeRepo = {
    find: vi.fn().mockResolvedValue(coneIds.map((id) => ({ id }))),
  };
  const relicSetRepo = { find: vi.fn().mockResolvedValue(sets) };
  const relicRepo = { find: vi.fn().mockResolvedValue(relics) };
  const mainStatRepo = { find: vi.fn().mockResolvedValue([]) };
  const mainAffixRepo = { find: vi.fn().mockResolvedValue(affixes) };
  const manager = {
    delete: vi.fn().mockResolvedValue(undefined),
    create: vi.fn((_entity: unknown, data: object) => data),
    save: vi.fn().mockResolvedValue(undefined),
  };
  const dataSource = {
    transaction: vi.fn(async (work: (m: typeof manager) => Promise<void>) =>
      work(manager),
    ),
  };
  const service = new BuildsService(
    buildRepo as never,
    characterRepo as never,
    lightConeRepo as never,
    relicSetRepo as never,
    relicRepo as never,
    mainStatRepo as never,
    mainAffixRepo as never,
    dataSource as never,
  );
  return {
    service,
    buildRepo,
    characterRepo,
    lightConeRepo,
    relicSetRepo,
    relicRepo,
    mainStatRepo,
    mainAffixRepo,
    manager,
    dataSource,
  };
}

/** Piezas de 5★ (una por ranura) que apuntan al grupo de afijos de cada ranura. */
const SLOT_RELICS = [
  { type: 'HEAD', rarity: 5, mainAffixId: 51 },
  { type: 'HAND', rarity: 5, mainAffixId: 52 },
  { type: 'BODY', rarity: 5, mainAffixId: 53 },
  { type: 'FOOT', rarity: 5, mainAffixId: 54 },
  { type: 'NECK', rarity: 5, mainAffixId: 55 },
  { type: 'OBJECT', rarity: 5, mainAffixId: 56 },
];

function affixRow(
  group_id: number,
  affix_id: number,
  property: string,
  name: string,
  is_percent: boolean,
  base: number,
  step: number,
) {
  return { group_id, affix_id, property, name, is_percent, base, step };
}

const AFFIXES = [
  affixRow(51, 1, 'HPDelta', 'PV', false, 112.896, 39.5136),
  affixRow(52, 2, 'AttackDelta', 'ATQ', false, 56.448, 19.7568),
  affixRow(53, 3, 'HPAddedRatio', 'PV', true, 0.06912, 0.024192),
  affixRow(53, 4, 'AttackAddedRatio', 'ATQ', true, 0.06912, 0.024192),
  affixRow(53, 5, 'CriticalChanceBase', 'Prob. CRIT', true, 0.05184, 0.018144),
  affixRow(53, 10, 'CriticalDamageBase', 'DAÑO CRIT', true, 0.10368, 0.036288),
  affixRow(54, 6, 'AttackAddedRatio', 'ATQ', true, 0.06912, 0.024192),
  affixRow(54, 7, 'SpeedDelta', 'VEL', false, 4.032, 1.4),
  affixRow(55, 8, 'AttackAddedRatio', 'ATQ', true, 0.062208, 0.021773),
  affixRow(56, 9, 'AttackAddedRatio', 'ATQ', true, 0.06912, 0.024192),
];

/** Consultas de piezas de un set (las otras consultas a `relics` son las de las principales). */
function pieceQueries(repo: { find: { mock: { calls: unknown[][] } } }) {
  return repo.find.mock.calls.filter(
    ([options]) =>
      typeof options === 'object' &&
      options !== null &&
      'where' in options &&
      typeof options.where === 'object' &&
      options.where !== null &&
      'setId' in options.where,
  );
}

const coneBuild = {
  kind: 'light_cone' as const,
  itemId: 23001,
  priority: 'S' as const,
  position: 1,
};

describe('BuildsService.replaceForCharacter', () => {
  it('borra y luego inserta las filas dentro de la transacción', async () => {
    const { service, manager, dataSource } = buildService({
      coneIds: [23001],
      sets: [
        { id: 102, is_planar: false },
        { id: 306, is_planar: true },
      ],
    });

    const result = await service.replaceForCharacter(1102, {
      builds: [
        {
          kind: 'light_cone',
          itemId: 23001,
          priority: 'S',
          position: 1,
          note: 'Insuperable',
        },
        { kind: 'relic_set', itemId: 102, priority: 'S', position: 1 },
        { kind: 'planar', itemId: 306, priority: 'A', position: 2 },
      ],
    });

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(CharacterBuild, {
      character_id: 1102,
    });
    expect(manager.save).toHaveBeenCalledWith(CharacterBuild, [
      {
        character_id: 1102,
        kind: 'light_cone',
        item_id: 23001,
        priority: 'S',
        position: 1,
        note: 'Insuperable',
        patch: null,
      },
      {
        character_id: 1102,
        kind: 'relic_set',
        item_id: 102,
        priority: 'S',
        position: 1,
        note: null,
        patch: null,
      },
      {
        character_id: 1102,
        kind: 'planar',
        item_id: 306,
        priority: 'A',
        position: 2,
        note: null,
        patch: null,
      },
    ]);
    expect(manager.delete.mock.invocationCallOrder[0]).toBeLessThan(
      manager.save.mock.invocationCallOrder[0],
    );
    expect(result.basis.level).toBe(80);
  });

  it('guarda el patch recibido en todas las filas', async () => {
    const { service, manager } = buildService({
      coneIds: [23001],
      sets: [{ id: 102, is_planar: false }],
    });

    await service.replaceForCharacter(1102, {
      patch: '3.8',
      builds: [
        coneBuild,
        { kind: 'relic_set', itemId: 102, priority: 'S', position: 1 },
      ],
    });

    expect(manager.save).toHaveBeenCalledWith(CharacterBuild, [
      expect.objectContaining({ item_id: 23001, patch: '3.8' }),
      expect.objectContaining({ item_id: 102, patch: '3.8' }),
    ]);
  });

  it.each([
    ['ausente', {}],
    ['null', { patch: null as unknown as string }],
  ])('guarda patch null si está %s', async (_label, extra) => {
    const { service, manager } = buildService({ coneIds: [23001] });

    await service.replaceForCharacter(1102, {
      ...extra,
      builds: [coneBuild],
    });

    expect(manager.save).toHaveBeenCalledWith(CharacterBuild, [
      expect.objectContaining({ patch: null }),
    ]);
  });

  it('con lista vacía no guarda el patch enviado', async () => {
    const { service, manager } = buildService();

    const result = await service.replaceForCharacter(1102, {
      patch: '3.8',
      builds: [],
    });

    expect(manager.delete).toHaveBeenCalledWith(CharacterBuild, {
      character_id: 1102,
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(result.patch).toBeNull();
  });

  it('con lista vacía borra todo y no inserta ni consulta conos o sets', async () => {
    const { service, manager, lightConeRepo, relicSetRepo } = buildService();

    const result = await service.replaceForCharacter(1102, { builds: [] });

    expect(manager.delete).toHaveBeenCalledWith(CharacterBuild, {
      character_id: 1102,
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(lightConeRepo.find).not.toHaveBeenCalled();
    expect(relicSetRepo.find).not.toHaveBeenCalled();
    expect(result.light_cones).toEqual([]);
    expect(result.relic_sets).toEqual([]);
    expect(result.planars).toEqual([]);
  });

  it('lanza NotFoundException si el personaje no existe y no abre la transacción', async () => {
    const { service, dataSource } = buildService({ characterExists: false });

    const call = service.replaceForCharacter(9999, { builds: [] });

    await expect(call).rejects.toThrow(NotFoundException);
    await expect(call).rejects.toThrow(
      'No se encontró ningún personaje con el ID 9999',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('lanza BadRequestException si un cono no existe', async () => {
    const { service, dataSource } = buildService({ coneIds: [23001] });

    const call = service.replaceForCharacter(1102, {
      builds: [
        { kind: 'light_cone', itemId: 23001, priority: 'S', position: 1 },
        { kind: 'light_cone', itemId: 99999, priority: 'A', position: 1 },
      ],
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'No existen conos de luz con los ID: 99999',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('lanza BadRequestException si un set no existe', async () => {
    const { service, dataSource } = buildService();

    const call = service.replaceForCharacter(1102, {
      builds: [{ kind: 'relic_set', itemId: 777, priority: 'S', position: 1 }],
    });

    await expect(call).rejects.toThrow(
      'No existen sets de reliquias con los ID: 777',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza un set planar usado como relic_set', async () => {
    const { service, dataSource } = buildService({
      sets: [{ id: 306, is_planar: true }],
    });

    const call = service.replaceForCharacter(1102, {
      builds: [{ kind: 'relic_set', itemId: 306, priority: 'S', position: 1 }],
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'El set 306 es un ornamento planetario: usa kind "planar"',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza un set de caverna usado como planar', async () => {
    const { service, dataSource } = buildService({
      sets: [{ id: 102, is_planar: false }],
    });

    const call = service.replaceForCharacter(1102, {
      builds: [{ kind: 'planar', itemId: 102, priority: 'S', position: 1 }],
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'El set 102 no es un ornamento planetario: usa kind "relic_set"',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza duplicados sin hacer ninguna consulta', async () => {
    const { service, characterRepo, lightConeRepo, relicSetRepo, dataSource } =
      buildService();

    await expect(
      service.replaceForCharacter(1102, {
        builds: [
          { kind: 'light_cone', itemId: 23001, priority: 'S', position: 1 },
          { kind: 'light_cone', itemId: 23001, priority: 'A', position: 1 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(characterRepo.exists).not.toHaveBeenCalled();
    expect(lightConeRepo.find).not.toHaveBeenCalled();
    expect(relicSetRepo.find).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
});

describe('BuildsService.replaceForCharacter con estadísticas principales', () => {
  it('guarda las principales válidas dentro de la transacción', async () => {
    const { service, manager } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: ['CriticalChanceBase'], FOOT: ['SpeedDelta'] },
    });

    expect(manager.delete).toHaveBeenCalledWith(CharacterMainStat, {
      character_id: 1102,
    });
    expect(manager.save).toHaveBeenCalledWith(CharacterMainStat, [
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalChanceBase',
        position: 1,
      },
      { character_id: 1102, slot: 'FOOT', property: 'SpeedDelta', position: 1 },
    ]);
  });

  it('guarda dos opciones del torso con position 1 y 2 en el orden recibido', async () => {
    const { service, manager } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: ['CriticalDamageBase', 'CriticalChanceBase'] },
    });

    expect(manager.save).toHaveBeenCalledWith(CharacterMainStat, [
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalDamageBase',
        position: 1,
      },
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalChanceBase',
        position: 2,
      },
    ]);
  });

  it('acepta un texto suelto y lo guarda como una única opción', async () => {
    const { service, manager } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: 'CriticalChanceBase' as unknown as string[] },
    });

    expect(manager.save).toHaveBeenCalledWith(CharacterMainStat, [
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalChanceBase',
        position: 1,
      },
    ]);
  });

  it('un array vacío es sin recomendación y no cuenta como principales', async () => {
    const { service, manager } = buildService({ coneIds: [23001] });

    await service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: [] },
    });

    expect(manager.save).toHaveBeenCalledTimes(1);
    expect(manager.save).toHaveBeenCalledWith(
      CharacterBuild,
      expect.any(Array),
    );
  });

  it('rechaza opciones repetidas en una ranura', async () => {
    const { service, dataSource } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    const call = service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: ['CriticalChanceBase', 'CriticalChanceBase'] },
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'Torso (BODY): no puede repetir estadísticas principales (CriticalChanceBase)',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza más de 3 opciones en una ranura', async () => {
    const { service, dataSource } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await expect(
      service.replaceForCharacter(1102, {
        builds: [coneBuild],
        mainStats: {
          BODY: [
            'HPAddedRatio',
            'AttackAddedRatio',
            'CriticalChanceBase',
            'CriticalDamageBase',
          ],
        },
      }),
    ).rejects.toThrow(
      'Torso (BODY): admite como máximo 3 estadísticas principales',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza una opción inválida dentro de la lista y no abre la transacción', async () => {
    const { service, dataSource } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await expect(
      service.replaceForCharacter(1102, {
        builds: [coneBuild],
        mainStats: { BODY: ['CriticalChanceBase', 'SpeedDelta'] },
      }),
    ).rejects.toThrow(
      'Torso (BODY): "SpeedDelta" no es una estadística principal válida. Opciones: HPAddedRatio, AttackAddedRatio, CriticalChanceBase, CriticalDamageBase',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza VEL en el torso con las opciones válidas y no abre la transacción', async () => {
    const { service, dataSource } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    const call = service.replaceForCharacter(1102, {
      builds: [coneBuild],
      mainStats: { BODY: ['SpeedDelta'] },
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'Torso (BODY): "SpeedDelta" no es una estadística principal válida. Opciones: HPAddedRatio, AttackAddedRatio, CriticalChanceBase, CriticalDamageBase',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('avisa que hay que sincronizar si no hay afijos', async () => {
    const { service } = buildService({ coneIds: [23001] });

    await expect(
      service.replaceForCharacter(1102, {
        builds: [coneBuild],
        mainStats: { BODY: ['CriticalChanceBase'] },
      }),
    ).rejects.toThrow(
      'No hay estadísticas principales sincronizadas para Torso (BODY): ejecuta POST /relics/sync',
    );
  });

  it('rechaza principales sin builds', async () => {
    const { service, dataSource } = buildService({
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    const call = service.replaceForCharacter(1102, {
      builds: [],
      mainStats: { BODY: ['CriticalChanceBase'] },
    });

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow(
      'No puedes cargar estadísticas principales sin builds',
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('sin mainStats borra las principales y no guarda ninguna', async () => {
    const { service, manager } = buildService({ coneIds: [23001] });

    await service.replaceForCharacter(1102, { builds: [coneBuild] });

    expect(manager.delete).toHaveBeenCalledWith(CharacterMainStat, {
      character_id: 1102,
    });
    expect(manager.save).toHaveBeenCalledTimes(1);
    expect(manager.save).toHaveBeenCalledWith(
      CharacterBuild,
      expect.any(Array),
    );
  });

  it('un mainStats vacío cuenta como sin principales', async () => {
    const { service, manager } = buildService();

    await service.replaceForCharacter(1102, { builds: [], mainStats: {} });

    expect(manager.save).not.toHaveBeenCalled();
  });
});

describe('BuildsService.getForCharacter', () => {
  it('devuelve la forma vacía sin consultar conos, sets ni piezas', async () => {
    const { service, lightConeRepo, relicSetRepo, relicRepo } = buildService();

    const result = await service.getForCharacter(seele);

    expect(lightConeRepo.find).not.toHaveBeenCalled();
    expect(relicSetRepo.find).not.toHaveBeenCalled();
    expect(relicRepo.find).not.toHaveBeenCalled();
    expect(result.basis).toEqual({
      level: 80,
      character: { hp: 931.39, atk: 640.33, def: 363.83, spd: 115 },
      light_cone_id: null,
      light_cone: null,
    });
  });

  it('calcula el impacto con Seele, En la noche y el set 102', async () => {
    const { service, buildRepo, lightConeRepo, relicSetRepo, relicRepo } =
      buildService();
    buildRepo.find.mockResolvedValue([
      {
        kind: 'light_cone',
        item_id: 23001,
        priority: 'S',
        position: 1,
        note: null,
      },
      {
        kind: 'relic_set',
        item_id: 102,
        priority: 'S',
        position: 1,
        note: null,
      },
    ]);
    lightConeRepo.find.mockResolvedValue([
      {
        id: 23001,
        name: 'En la noche',
        rarity: 5,
        path: 'Hunt',
        icon: 'icon/light_cone/23001.png',
        preview: 'preview',
        portrait: 'portrait',
        promotions: {
          values: [
            {
              hp: { base: 489.6, step: 7.2 },
              atk: { base: 269.28, step: 3.96 },
              def: { base: 214.2, step: 3.15 },
            },
          ],
        },
      },
    ]);
    relicSetRepo.find.mockResolvedValue([
      {
        id: 102,
        name: 'Pistolera',
        icon: 'icon/relic/102.png',
        desc_two: 'dos',
        desc_four: 'cuatro',
        is_planar: false,
        properties_two: [{ type: 'AttackAddedRatio', value: 0.12 }],
        properties_four: [{ type: 'SpeedAddedRatio', value: 0.06 }],
      },
    ]);

    relicRepo.find.mockResolvedValue([
      {
        id: 10201,
        setId: 102,
        name: 'Casco',
        rarity: 4,
        type: 'HEAD',
        icon: 'icon/relic/102_0.png',
      },
      {
        id: 10101,
        setId: 102,
        name: 'Casco',
        rarity: 5,
        type: 'HEAD',
        icon: 'icon/relic/102_0.png',
      },
      {
        id: 10103,
        setId: 102,
        name: 'Cuerpo',
        rarity: 5,
        type: 'BODY',
        icon: 'icon/relic/102_2.png',
      },
    ]);

    const result = await service.getForCharacter(seele);

    expect(lightConeRepo.find).toHaveBeenCalledTimes(1);
    expect(relicSetRepo.find).toHaveBeenCalledTimes(1);
    expect(pieceQueries(relicRepo)).toHaveLength(1);
    expect(relicRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { setId: In([102]) } }),
    );
    expect(result.basis.light_cone_id).toBe(23001);
    expect(result.light_cones[0].light_cone.stats_lv80).toEqual({
      hp: 1058.4,
      atk: 582.12,
      def: 463.05,
    });
    const [entry] = result.relic_sets;
    expect(entry.impact.two[0]).toMatchObject({
      base: 1222.45,
      gained: 146.69,
    });
    expect(entry.impact.four?.[0]).toMatchObject({ gained: 6.9 });
    expect(entry.set.pieces).toEqual([
      { slot: 'HEAD', name: 'Casco', icon: 'icon/relic/102_0.png', rarity: 5 },
      { slot: 'BODY', name: 'Cuerpo', icon: 'icon/relic/102_2.png', rarity: 5 },
    ]);
  });

  it('con solo conos no consulta las piezas de reliquias', async () => {
    const { service, buildRepo, lightConeRepo, relicSetRepo, relicRepo } =
      buildService();
    buildRepo.find.mockResolvedValue([
      {
        kind: 'light_cone',
        item_id: 23001,
        priority: 'S',
        position: 1,
        note: null,
      },
    ]);
    lightConeRepo.find.mockResolvedValue([]);

    await service.getForCharacter(seele);

    expect(lightConeRepo.find).toHaveBeenCalledTimes(1);
    expect(relicSetRepo.find).not.toHaveBeenCalled();
    expect(pieceQueries(relicRepo)).toHaveLength(0);
  });

  it('hace una sola consulta de piezas para todos los sets (cavernas y planares)', async () => {
    const { service, buildRepo, relicRepo } = buildService();
    buildRepo.find.mockResolvedValue([
      {
        kind: 'relic_set',
        item_id: 102,
        priority: 'S',
        position: 1,
        note: null,
      },
      { kind: 'planar', item_id: 306, priority: 'S', position: 1, note: null },
    ]);

    const result = await service.getForCharacter(seele);

    expect(pieceQueries(relicRepo)).toHaveLength(1);
    expect(relicRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { setId: In([102, 306]) } }),
    );
    expect(result.relic_sets).toEqual([]);
  });

  it('sin builds devuelve main_stats vacío y no consulta las principales', async () => {
    const { service, mainStatRepo, mainAffixRepo } = buildService({
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    const result = await service.getForCharacter(seele);

    expect(result.main_stats).toEqual([]);
    expect(mainStatRepo.find).not.toHaveBeenCalled();
    expect(mainAffixRepo.find).not.toHaveBeenCalled();
  });

  it('con builds calcula cabeza y manos automáticas más las cargadas', async () => {
    const { service, buildRepo, mainStatRepo, lightConeRepo, mainAffixRepo } =
      buildService({ relics: SLOT_RELICS, affixes: AFFIXES });
    buildRepo.find.mockResolvedValue([
      {
        kind: 'light_cone',
        item_id: 23001,
        priority: 'S',
        position: 1,
        note: null,
      },
    ]);
    lightConeRepo.find.mockResolvedValue([
      {
        id: 23001,
        name: 'En la noche',
        rarity: 5,
        path: 'Hunt',
        icon: 'icon',
        preview: 'preview',
        portrait: 'portrait',
        promotions: {
          values: [
            {
              hp: { base: 489.6, step: 7.2 },
              atk: { base: 269.28, step: 3.96 },
              def: { base: 214.2, step: 3.15 },
            },
          ],
        },
      },
    ]);
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'FOOT', property: 'SpeedDelta', position: 1 },
      {
        character_id: 1102,
        slot: 'OBJECT',
        property: 'AttackAddedRatio',
        position: 1,
      },
    ]);

    const result = await service.getForCharacter(seele);

    expect(mainStatRepo.find).toHaveBeenCalledWith({
      where: { character_id: 1102 },
      order: { slot: 'ASC', position: 'ASC' },
    });
    expect(mainAffixRepo.find).toHaveBeenCalledTimes(1);
    expect(result.main_stats.map((entry) => entry.slot)).toEqual([
      'HEAD',
      'HAND',
      'FOOT',
      'OBJECT',
    ]);
    expect(result.main_stats[0].options).toHaveLength(1);
    expect(result.main_stats[0].options[0]).toMatchObject({
      type: 'HPDelta',
      value_at_15: 705.6,
      impact: { kind: 'flat', gained: 705.6 },
    });
    expect(result.main_stats[1].options[0]).toMatchObject({
      type: 'AttackDelta',
      value_at_15: 352.8,
    });
    expect(result.main_stats[2].options[0]).toMatchObject({
      type: 'SpeedDelta',
      value_at_15: 25.032,
      impact: { gained: 25.03 },
    });
    expect(result.main_stats[3].options[0].impact).toMatchObject({
      kind: 'percent_of_base',
      percent: 43.2,
      base: 1222.45,
      gained: 528.1,
    });
  });

  it('arma las opciones de una ranura en el orden de position', async () => {
    const { service, buildRepo, mainStatRepo } = buildService({
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });
    buildRepo.find.mockResolvedValue([
      { kind: 'planar', item_id: 306, priority: 'S', position: 1, note: null },
    ]);
    mainStatRepo.find.mockResolvedValue([
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalChanceBase',
        position: 1,
      },
      {
        character_id: 1102,
        slot: 'BODY',
        property: 'CriticalDamageBase',
        position: 2,
      },
    ]);

    const result = await service.getForCharacter(seele);

    const body = result.main_stats.find((entry) => entry.slot === 'BODY');
    expect(body?.options.map((option) => option.type)).toEqual([
      'CriticalChanceBase',
      'CriticalDamageBase',
    ]);
  });

  it('sin afijos sincronizados devuelve main_stats vacío', async () => {
    const { service, buildRepo, mainStatRepo } = buildService();
    buildRepo.find.mockResolvedValue([
      { kind: 'planar', item_id: 306, priority: 'S', position: 1, note: null },
    ]);
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'OBJECT', property: 'AttackAddedRatio' },
    ]);

    const result = await service.getForCharacter(seele);

    expect(result.main_stats).toEqual([]);
  });
});

describe('BuildsService.getForAdmin', () => {
  const planar = {
    kind: 'planar',
    item_id: 306,
    priority: 'S',
    position: 1,
    note: null,
  };

  it('con datos válidos devuelve la misma build que la lectura pública y sin problemas', async () => {
    const { service, buildRepo, mainStatRepo } = buildService({
      sets: [{ id: 306, is_planar: true }],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });
    buildRepo.find.mockResolvedValue([planar]);
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'BODY', property: 'CriticalChanceBase' },
    ]);

    const publica = await service.getForCharacter(seele);
    const result = await service.getForAdmin(1102);

    expect(result).toEqual({ ...publica, issues: [] });
  });

  it('informa la principal guardada que ya no es opción de su ranura', async () => {
    const { service, buildRepo, mainStatRepo } = buildService({
      sets: [{ id: 306, is_planar: true }],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });
    buildRepo.find.mockResolvedValue([planar]);
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'BODY', property: 'CriticalChanceBase' },
      { character_id: 1102, slot: 'BODY', property: 'SpeedDelta' },
    ]);

    const result = await service.getForAdmin(1102);

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toContain(
      '"SpeedDelta" no es una estadística principal válida',
    );
  });

  it('sin reliquias sincronizadas informa cada ranura con principales guardadas', async () => {
    const { service, buildRepo, mainStatRepo } = buildService({
      sets: [{ id: 306, is_planar: true }],
    });
    buildRepo.find.mockResolvedValue([planar]);
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'OBJECT', property: 'AttackAddedRatio' },
    ]);

    const result = await service.getForAdmin(1102);

    expect(result.main_stats).toEqual([]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatch(
      /^No hay estadísticas principales sincronizadas para .+: ejecuta POST \/relics\/sync$/,
    );
  });

  it('sin reliquias sincronizadas ni principales guardadas no informa nada', async () => {
    const { service, buildRepo } = buildService({
      sets: [{ id: 306, is_planar: true }],
    });
    buildRepo.find.mockResolvedValue([planar]);

    const result = await service.getForAdmin(1102);

    expect(result.issues).toEqual([]);
  });

  it('informa las principales guardadas sin builds', async () => {
    const { service, mainStatRepo } = buildService({
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });
    mainStatRepo.find.mockResolvedValue([
      { character_id: 1102, slot: 'BODY', property: 'CriticalChanceBase' },
    ]);

    const result = await service.getForAdmin(1102);

    expect(result.issues).toEqual([
      'Hay estadísticas principales guardadas sin builds',
    ]);
  });

  it('devuelve 404 si el personaje no existe', async () => {
    const { service, characterRepo } = buildService();
    characterRepo.findOne.mockResolvedValue(null);

    await expect(service.getForAdmin(9999)).rejects.toThrow(
      new NotFoundException('No se encontró ningún personaje con el ID 9999'),
    );
  });
});

describe('BuildsService.getMainStatOptions', () => {
  const option = (property: string, name: string, is_percent: boolean) => ({
    property,
    name,
    is_percent,
  });

  it('devuelve las cuatro ranuras elegibles en orden, sin base ni step', async () => {
    const { service } = buildService({
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });

    await expect(service.getMainStatOptions()).resolves.toStrictEqual([
      {
        slot: 'BODY',
        options: [
          option('HPAddedRatio', 'PV', true),
          option('AttackAddedRatio', 'ATQ', true),
          option('CriticalChanceBase', 'Prob. CRIT', true),
          option('CriticalDamageBase', 'DAÑO CRIT', true),
        ],
      },
      {
        slot: 'FOOT',
        options: [
          option('AttackAddedRatio', 'ATQ', true),
          option('SpeedDelta', 'VEL', false),
        ],
      },
      { slot: 'NECK', options: [option('AttackAddedRatio', 'ATQ', true)] },
      { slot: 'OBJECT', options: [option('AttackAddedRatio', 'ATQ', true)] },
    ]);
  });

  it('sin reliquias sincronizadas devuelve las cuatro ranuras vacías', async () => {
    const { service } = buildService();

    await expect(service.getMainStatOptions()).resolves.toEqual([
      { slot: 'BODY', options: [] },
      { slot: 'FOOT', options: [] },
      { slot: 'NECK', options: [] },
      { slot: 'OBJECT', options: [] },
    ]);
  });

  it('el PUT acepta cada opción ofrecida', async () => {
    const { service, manager } = buildService({
      coneIds: [23001],
      relics: SLOT_RELICS,
      affixes: AFFIXES,
    });
    const offered = (await service.getMainStatOptions()).flatMap(
      ({ slot, options }) =>
        options.map(({ property }) => ({ slot, property })),
    );
    expect(offered).toHaveLength(8);

    for (const { slot, property } of offered) {
      await service.replaceForCharacter(1102, {
        builds: [coneBuild],
        mainStats: { [slot]: [property] },
      });

      expect(manager.save).toHaveBeenCalledWith(CharacterMainStat, [
        { character_id: 1102, slot, property, position: 1 },
      ]);
    }
  });
});
