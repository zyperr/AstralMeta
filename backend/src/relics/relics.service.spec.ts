import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RelicService } from './relics.service.js';

const relicsJson = {
  '61011': {
    id: '61011',
    set_id: '101',
    name: 'Capucha {F#de la}{M#del} salvado{F#ra}{M#r}',
    rarity: 5,
    type: 'HEAD',
    max_level: 15,
    main_affix_id: '1',
    sub_affix_id: '2',
    icon: 'icon/relic/101_0.png',
  },
};

const setsJson = {
  '102': {
    id: '102',
    name: 'Pistolera de la espiga silvestre',
    desc: ['ATQ +12%.', 'La VEL del portador aumenta en un 6%.'],
    properties: [
      [{ type: 'AttackAddedRatio', value: 0.12 }],
      [{ type: 'SpeedAddedRatio', value: 0.06 }],
    ],
    icon: 'icon/relic/102.png',
  },
  '306': {
    id: '306',
    name: 'Salsotto inerte',
    desc: ['La Prob. CRIT aumenta en un 8%.'],
    properties: [[{ type: 'CriticalChanceBase', value: 0.08 }]],
    icon: 'icon/relic/306.png',
  },
};

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body };
}

const mainAffixesJson = {
  '52': {
    id: '52',
    affixes: {
      '1': {
        affix_id: '1',
        property: 'AttackDelta',
        base: 56.448,
        step: 19.7568,
      },
    },
  },
};

const subAffixesJson = {
  '2': {
    id: '2',
    affixes: {
      '5': {
        affix_id: '5',
        property: 'CriticalChanceBase',
        base: 0.02592,
        step: 0.00324,
        step_num: 2,
      },
    },
  },
};

const propertiesJson = {
  AttackDelta: { type: 'AttackDelta', name: 'ATQ', percent: false },
  CriticalChanceBase: {
    type: 'CriticalChanceBase',
    name: 'Prob. CRIT',
    percent: true,
  },
};

function buildService(
  setsResponse: ReturnType<typeof jsonResponse>,
  affixesResponse: ReturnType<typeof jsonResponse> = jsonResponse(
    mainAffixesJson,
  ),
  subAffixesResponse: ReturnType<typeof jsonResponse> = jsonResponse(
    subAffixesJson,
  ),
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('relic_sets.json')) return setsResponse;
      if (url.endsWith('relic_main_affixes.json')) return affixesResponse;
      if (url.endsWith('relic_sub_affixes.json')) return subAffixesResponse;
      if (url.endsWith('properties.json')) return jsonResponse(propertiesJson);
      return jsonResponse(relicsJson);
    }),
  );
  const relicRepo = { upsert: vi.fn().mockResolvedValue(undefined) };
  const setRepo = { upsert: vi.fn().mockResolvedValue(undefined) };
  const affixRepo = { upsert: vi.fn().mockResolvedValue(undefined) };
  const subAffixRepo = { upsert: vi.fn().mockResolvedValue(undefined) };
  const service = new RelicService(
    relicRepo as never,
    setRepo as never,
    affixRepo as never,
    subAffixRepo as never,
  );
  return { service, relicRepo, setRepo, affixRepo, subAffixRepo };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RelicService.syncRelicsFromApi', () => {
  it('guarda piezas y sets cuando bajan los dos JSON', async () => {
    const { service, relicRepo, setRepo } = buildService(
      jsonResponse(setsJson),
    );

    const result = await service.syncRelicsFromApi();

    expect(relicRepo.upsert).toHaveBeenCalledTimes(1);
    expect(setRepo.upsert).toHaveBeenCalledTimes(1);
    // El nombre se guarda sin las marcas de género del juego
    expect(relicRepo.upsert.mock.calls[0][0][0].name).toBe(
      'Capucha del salvador',
    );
    const [sets, conflict] = setRepo.upsert.mock.calls[0];
    expect(conflict).toEqual(['id']);
    expect(sets.map((s: { id: number }) => s.id)).toEqual([102, 306]);
    expect(result).toEqual({
      message: 'Sincronización exitosa',
      total: 1,
      sets: 2,
      main_affixes: 1,
      sub_affixes: 1,
    });
  });

  it('guarda las estadísticas principales con upsert por grupo y afijo', async () => {
    const { service, affixRepo } = buildService(jsonResponse(setsJson));

    const result = await service.syncRelicsFromApi();

    expect(affixRepo.upsert).toHaveBeenCalledTimes(1);
    const [rows, conflict] = affixRepo.upsert.mock.calls[0];
    expect(conflict).toEqual(['group_id', 'affix_id']);
    expect(rows).toEqual([
      {
        group_id: 52,
        affix_id: 1,
        property: 'AttackDelta',
        name: 'ATQ',
        is_percent: false,
        base: 56.448,
        step: 19.7568,
      },
    ]);
    expect(result.main_affixes).toBe(1);
  });

  it('si relic_main_affixes.json falla no toca los afijos, sigue con las piezas y avisa', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const { service, relicRepo, setRepo, affixRepo } = buildService(
      jsonResponse(setsJson),
      jsonResponse({}, false, 503),
    );

    const result = await service.syncRelicsFromApi();

    expect(relicRepo.upsert).toHaveBeenCalledTimes(1);
    expect(setRepo.upsert).toHaveBeenCalledTimes(1);
    expect(affixRepo.upsert).not.toHaveBeenCalled();
    expect(result.main_affixes).toBeNull();
    expect(result.total).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'No se pudieron sincronizar las estadísticas principales',
      ),
    );
  });

  it('si relic_sets.json falla guarda las piezas, no toca los sets y avisa', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const { service, relicRepo, setRepo } = buildService(
      jsonResponse({}, false, 500),
    );

    const result = await service.syncRelicsFromApi();

    expect(relicRepo.upsert).toHaveBeenCalledTimes(1);
    expect(setRepo.upsert).not.toHaveBeenCalled();
    expect(result.sets).toBeNull();
    expect(result.total).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'No se pudieron sincronizar los sets de reliquias',
      ),
    );
  });

  it('guarda los substats con upsert por grupo y afijo, sin el sufijo Base', async () => {
    const { service, subAffixRepo } = buildService(jsonResponse(setsJson));

    const result = await service.syncRelicsFromApi();

    expect(subAffixRepo.upsert).toHaveBeenCalledTimes(1);
    const [rows, conflict] = subAffixRepo.upsert.mock.calls[0];
    expect(conflict).toEqual(['group_id', 'affix_id']);
    expect(rows).toEqual([
      {
        group_id: 2,
        affix_id: 5,
        property: 'CriticalChance',
        name: 'Prob. CRIT',
        is_percent: true,
        base: 0.02592,
        step: 0.00324,
        step_num: 2,
      },
    ]);
    expect(result.sub_affixes).toBe(1);
  });

  it('si relic_sub_affixes.json falla no toca los substats, sigue con lo demás y avisa', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const { service, relicRepo, affixRepo, subAffixRepo } = buildService(
      jsonResponse(setsJson),
      jsonResponse(mainAffixesJson),
      jsonResponse({}, false, 503),
    );

    const result = await service.syncRelicsFromApi();

    expect(relicRepo.upsert).toHaveBeenCalledTimes(1);
    expect(affixRepo.upsert).toHaveBeenCalledTimes(1);
    expect(subAffixRepo.upsert).not.toHaveBeenCalled();
    expect(result.sub_affixes).toBeNull();
    expect(result.main_affixes).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'No se pudieron sincronizar los substats de reliquias',
      ),
    );
  });
});

describe('RelicService.getAffixes (R39)', () => {
  it('lista los afijos principales y los substats con los nombres que usa el editor', async () => {
    const { service, affixRepo, subAffixRepo } = buildService(
      jsonResponse(setsJson),
    );
    const findPrincipales = vi.fn().mockResolvedValue([
      {
        group_id: 52,
        affix_id: 1,
        property: 'AttackDelta',
        name: 'ATQ',
        is_percent: false,
        base: 56.448,
        step: 19.7568,
      },
    ]);
    Object.assign(affixRepo, { find: findPrincipales });
    Object.assign(subAffixRepo, {
      find: vi.fn().mockResolvedValue([
        {
          group_id: 2,
          affix_id: 5,
          property: 'CriticalChance',
          name: 'Prob. CRIT',
          is_percent: true,
          base: 0.02592,
          step: 0.00324,
          step_num: 2,
        },
      ]),
    });

    expect(await service.getAffixes()).toEqual({
      principales: [
        {
          grupo: 52,
          afijo: 1,
          propiedad: 'AttackDelta',
          nombre: 'ATQ',
          esPorcentaje: false,
          base: 56.448,
          paso: 19.7568,
        },
      ],
      substats: [
        {
          grupo: 2,
          afijo: 5,
          propiedad: 'CriticalChance',
          nombre: 'Prob. CRIT',
          esPorcentaje: true,
          base: 0.02592,
          paso: 0.00324,
          pasosPorMejora: 2,
        },
      ],
    });
    expect(findPrincipales).toHaveBeenCalledWith({
      order: { group_id: 'ASC', affix_id: 'ASC' },
    });
  });
});
