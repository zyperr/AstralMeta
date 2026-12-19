import {
  buildEnemyRanks,
  buildMonsterIndex,
  collapseWorldLevels,
  collectEnemyDrops,
  domainTypeFor,
  selectFarmDomains,
} from './domain-parsers.js';

describe('collapseWorldLevels', () => {
  it('dominio 1001: nuevo ítem en WL 3, uno que se va en WL 4 y uno constante', () => {
    const base = [22, 2, 211, 212, 111011, 112001, 112011, 181001, 180001, 180006];
    const result = collapseWorldLevels([
      { worldLevel: 0, itemIds: base },
      { worldLevel: 1, itemIds: base },
      { worldLevel: 2, itemIds: base },
      {
        worldLevel: 3,
        itemIds: [22, 2, 211, 212, 213, 111011, 112001, 112011, 181001, 180001, 180006],
      },
      {
        worldLevel: 4,
        itemIds: [22, 2, 212, 213, 111011, 112001, 112011, 181001, 180001, 180006],
      },
      { worldLevel: 5, itemIds: [] },
      { worldLevel: 6, itemIds: [] },
    ]);
    expect(result.get(213)).toEqual({ minWorldLevel: 3, maxWorldLevel: null });
    expect(result.get(211)).toEqual({ minWorldLevel: 0, maxWorldLevel: 3 });
    expect(result.get(212)).toEqual({ minWorldLevel: 0, maxWorldLevel: null });
    expect(result.get(22)).toEqual({ minWorldLevel: 0, maxWorldLevel: null });
  });

  it('dominio 1101: los niveles vacíos no cuentan', () => {
    const items = [22, 2, 110406];
    const result = collapseWorldLevels([
      { worldLevel: 0, itemIds: [] },
      { worldLevel: 1, itemIds: [] },
      { worldLevel: 2, itemIds: items },
      { worldLevel: 3, itemIds: items },
      { worldLevel: 4, itemIds: items },
      { worldLevel: 5, itemIds: items },
      { worldLevel: 6, itemIds: [] },
    ]);
    expect(result.get(110406)).toEqual({ minWorldLevel: 2, maxWorldLevel: null });
  });

  it('un ítem que aparece en WL 1-2 y desaparece tiene máximo 2', () => {
    const result = collapseWorldLevels([
      { worldLevel: 1, itemIds: [10, 99] },
      { worldLevel: 2, itemIds: [10, 99] },
      { worldLevel: 3, itemIds: [99] },
      { worldLevel: 4, itemIds: [99] },
    ]);
    expect(result.get(10)).toEqual({ minWorldLevel: 1, maxWorldLevel: 2 });
    expect(result.get(99)).toEqual({ minWorldLevel: 1, maxWorldLevel: null });
  });

  it('un ítem con hueco intermedio se informa como rango continuo', () => {
    const result = collapseWorldLevels([
      { worldLevel: 0, itemIds: [10] },
      { worldLevel: 1, itemIds: [10] },
      { worldLevel: 2, itemIds: [99] },
      { worldLevel: 3, itemIds: [10] },
      { worldLevel: 4, itemIds: [10] },
    ]);
    expect(result.get(10)).toEqual({ minWorldLevel: 0, maxWorldLevel: null });
  });

  it('no asume que la entrada viene ordenada', () => {
    const result = collapseWorldLevels([
      { worldLevel: 4, itemIds: [20] },
      { worldLevel: 1, itemIds: [10, 20] },
      { worldLevel: 3, itemIds: [20] },
      { worldLevel: 2, itemIds: [10, 20] },
    ]);
    expect(result.get(10)).toEqual({ minWorldLevel: 1, maxWorldLevel: 2 });
    expect(result.get(20)).toEqual({ minWorldLevel: 1, maxWorldLevel: null });
  });

  it('devuelve un mapa vacío si todos los niveles están vacíos o no hay niveles', () => {
    expect(
      collapseWorldLevels([
        { worldLevel: 0, itemIds: [] },
        { worldLevel: 1, itemIds: [] },
      ]).size,
    ).toBe(0);
    expect(collapseWorldLevels([]).size).toBe(0);
  });
});

describe('domainTypeFor', () => {
  it('mapea cada tipo de farm', () => {
    expect(domainTypeFor('COCOON2', 'Eco de guerra: X')).toBe('ECHO_OF_WAR');
    expect(domainTypeFor('ELEMENT', 'Sombra estancada: X')).toBe('STAGNANT_SHADOW');
    expect(domainTypeFor('RELIC', 'Caverna de la corrosión: X')).toBe('CAVERN');
    expect(domainTypeFor('COCOON', 'Cáliz (carmesí): Flor de la Destrucción')).toBe(
      'CALYX_CRIMSON',
    );
    expect(domainTypeFor('COCOON', 'Cáliz (oro): Flor de los recuerdos')).toBe(
      'CALYX_GOLDEN',
    );
  });
});

describe('selectFarmDomains', () => {
  const rows = [
    {
      ID: 1001,
      WorldLevel: 1,
      Type: 'FARM_ENTRANCE',
      FarmType: 'COCOON',
      Name: { Hash: '222' },
      Desc: { Hash: '444' },
      ShowMonsterList: [10, 11],
      DisplayItemList: [{ ItemID: 22 }, { ItemID: 22 }, { ItemID: 2 }],
    },
    {
      ID: 1001,
      Type: 'FARM_ENTRANCE',
      FarmType: 'COCOON',
      Name: { Hash: '111' },
      Desc: { Hash: '333' },
      ShowMonsterList: [11, 12],
      DisplayItemList: [{ ItemID: 22 }],
    },
    { ID: 2000, Type: 'FARM_ENTRANCE', FarmType: 'RELIC', Name: { Hash: '5' } },
    { ID: 2500, Type: 'FARM_ENTRANCE', FarmType: 'OTRO', Name: { Hash: '7' } },
    { ID: 3000, Type: 'OTHER', FarmType: 'COCOON', Name: { Hash: '6' } },
    { ID: 4000, Type: 'FARM_ENTRANCE', FarmType: 'ELEMENT' },
  ];

  it('filtra por tipo, agrupa por ID y ordena por WorldLevel', () => {
    const result = selectFarmDomains(rows);
    expect(result.map((d) => d.id)).toEqual([1001, 2000, 4000]);

    const domain = result[0];
    expect(domain.farmType).toBe('COCOON');
    expect(domain.nameHashes).toEqual(['111', '222']);
    expect(domain.descHashes).toEqual(['333', '444']);
    expect(domain.monsterIds.sort()).toEqual([10, 11, 12]);
    expect(domain.levels).toEqual([
      { worldLevel: 0, itemIds: [22] },
      { worldLevel: 1, itemIds: [22, 2] },
    ]);
  });

  it('un dominio sin nombre queda con nameHashes vacío', () => {
    expect(selectFarmDomains(rows)[2].nameHashes).toEqual([]);
  });

  it('devuelve [] si la entrada no es un array', () => {
    expect(selectFarmDomains(null)).toEqual([]);
  });
});

describe('buildMonsterIndex', () => {
  const rows = [
    { MonsterID: 8001001, MonsterTemplateID: 800100, MonsterName: { Hash: 'a' } },
    { MonsterID: 800100, MonsterTemplateID: 800100, MonsterName: { Hash: 'b' } },
    { MonsterID: 8002001, MonsterTemplateID: 800200, MonsterName: { Hash: 'c' } },
    { MonsterID: 8002002, MonsterTemplateID: 800200, MonsterName: { Hash: 'd' } },
    { MonsterID: 8003001, MonsterTemplateID: 800300 },
  ];

  it('mapea cada MonsterID a su plantilla', () => {
    const { templateByMonsterId } = buildMonsterIndex(rows);
    expect(templateByMonsterId.get(8001001)).toBe(800100);
    expect(templateByMonsterId.get(8002002)).toBe(800200);
  });

  it('usa el nombre de la fila MonsterID === plantilla, o el de la primera si no existe', () => {
    const { nameHashByTemplate } = buildMonsterIndex(rows);
    expect(nameHashByTemplate.get(800100)).toBe('b');
    expect(nameHashByTemplate.get(800200)).toBe('c');
    expect(nameHashByTemplate.has(800300)).toBe(false);
  });

  it('tolera una entrada inválida', () => {
    expect(buildMonsterIndex(null).templateByMonsterId.size).toBe(0);
  });
});

describe('buildMonsterIndex: debilidades, resistencias y descripción', () => {
  const res = (type: string, value: number) => ({
    DamageType: type,
    Value: { Value: value },
  });
  const rows = [
    {
      MonsterID: 7001001,
      MonsterTemplateID: 700100,
      MonsterIntroduction: { Hash: 'x' },
      StanceWeakList: ['Wind'],
      DamageTypeResistance: [res('Wind', 0.5)],
    },
    {
      MonsterID: 700100,
      MonsterTemplateID: 700100,
      MonsterIntroduction: { Hash: 'canon' },
      StanceWeakList: ['Fire', 'Thunder', 'Fire', 'Desconocido'],
      DamageTypeResistance: [
        res('Ice', 0.2),
        res('Physical', 0.3),
        res('Raro', 0.9),
        { DamageType: 'Fire', Value: {} },
      ],
    },
    {
      MonsterID: 7002001,
      MonsterTemplateID: 700200,
      StanceWeakList: ['Quantum'],
      DamageTypeResistance: [],
    },
    { MonsterID: 7002002, MonsterTemplateID: 700200, MonsterIntroduction: { Hash: 'y' } },
    { MonsterID: 7003001, MonsterTemplateID: 700300 },
  ];

  it('toma debilidades y resistencias de la fila canónica, filtrando desconocidos y duplicados', () => {
    const index = buildMonsterIndex(rows);
    expect(index.weaknessesByTemplate.get(700100)).toEqual(['Fire', 'Thunder']);
    expect(index.resistancesByTemplate.get(700100)).toEqual({
      Ice: 0.2,
      Physical: 0.3,
    });
    expect(index.introHashByTemplate.get(700100)).toBe('canon');
  });

  it('sin fila canónica usa la primera; una lista vacía da un objeto vacío', () => {
    const index = buildMonsterIndex(rows);
    expect(index.weaknessesByTemplate.get(700200)).toEqual(['Quantum']);
    expect(index.resistancesByTemplate.get(700200)).toEqual({});
  });

  it('la descripción cae a la primera fila que la tenga', () => {
    expect(buildMonsterIndex(rows).introHashByTemplate.get(700200)).toBe('y');
  });

  it('una plantilla sin datos no aparece en los mapas', () => {
    const index = buildMonsterIndex(rows);
    expect(index.weaknessesByTemplate.has(700300)).toBe(false);
    expect(index.resistancesByTemplate.has(700300)).toBe(false);
    expect(index.introHashByTemplate.has(700300)).toBe(false);
  });
});

describe('buildEnemyRanks', () => {
  it('normaliza el rango del juego', () => {
    const ranks = buildEnemyRanks([
      { MonsterTemplateID: 1, Rank: 'Minion' },
      { MonsterTemplateID: 2, Rank: 'MinionLv2' },
      { MonsterTemplateID: 3, Rank: 'Elite' },
      { MonsterTemplateID: 4, Rank: 'LittleBoss' },
      { MonsterTemplateID: 5, Rank: 'BigBoss' },
    ]);
    expect([...ranks]).toEqual([
      [1, 'NORMAL'],
      [2, 'NORMAL'],
      [3, 'ELITE'],
      [4, 'BOSS'],
      [5, 'BIG_BOSS'],
    ]);
  });

  it('ignora rangos desconocidos, ausentes o claves del prototipo', () => {
    const ranks = buildEnemyRanks([
      { MonsterTemplateID: 1, Rank: 'Otro' },
      { MonsterTemplateID: 2 },
      { MonsterTemplateID: 3, Rank: 'toString' },
      { Rank: 'Elite' },
      null,
    ]);
    expect(ranks.size).toBe(0);
  });

  it('devuelve un mapa vacío si la entrada no es un array', () => {
    expect(buildEnemyRanks({}).size).toBe(0);
  });
});

describe('collectEnemyDrops', () => {
  it('une los ítems de todos los WorldLevel por plantilla', () => {
    const drops = collectEnemyDrops([
      { MonsterTemplateID: 1, WorldLevel: 0, DisplayItemList: [{ ItemID: 10 }] },
      {
        MonsterTemplateID: 1,
        WorldLevel: 1,
        DisplayItemList: [{ ItemID: 10 }, { ItemID: 11 }],
      },
      { MonsterTemplateID: 2 },
    ]);
    expect([...(drops.get(1) ?? [])].sort()).toEqual([10, 11]);
    expect(drops.get(2)?.size).toBe(0);
  });
});
