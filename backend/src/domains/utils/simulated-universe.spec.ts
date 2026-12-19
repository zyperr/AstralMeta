import {
  SIMULATED_UNIVERSE_ENEMY_SOURCE,
  isSimulatedUniverseEnemySource,
  linkSimulatedUniverseItems,
  parseRogueAreas,
  parseWorldImages,
  simulatedWorldName,
  worldFromComeFrom,
} from './simulated-universe.js';

describe('parseRogueAreas', () => {
  const rows = [
    { RogueAreaID: 100, Difficulty: 1 },
    { RogueAreaID: 135, AreaProgress: 3, Difficulty: 5 },
    {
      RogueAreaID: 130,
      AreaProgress: 3,
      Difficulty: 1,
      AreaNameID: { Hash: '16955164803271346676' },
      DisplayMonsterMap: { '1004022': 14 },
      DisplayMonsterMap2: {
        '1003011': 11,
        '1023010': 11,
        '1013020': 11,
        '8013010': 11,
      },
    },
    { RogueAreaID: 1001, AreaProgress: 101, Difficulty: 1 },
    { RogueAreaID: 110, AreaProgress: 1, Difficulty: 1 },
  ];

  it('elige la fila de menor dificultad por mundo y ordena por mundo', () => {
    const worlds = parseRogueAreas(rows);
    expect(worlds.map((w) => w.world)).toEqual([1, 3]);
    expect(worlds[1]).toEqual({
      world: 3,
      areaId: 130,
      nameHash: '16955164803271346676',
      bossIds: [1004022],
      featuredIds: [1003011, 1013020, 1023010, 8013010],
    });
    expect(worlds[0].nameHash).toBeNull();
  });

  it('desempata por menor RogueAreaID', () => {
    const worlds = parseRogueAreas([
      { RogueAreaID: 52, AreaProgress: 5, Difficulty: 1 },
      { RogueAreaID: 51, AreaProgress: 5, Difficulty: 1 },
    ]);
    expect(worlds[0].areaId).toBe(51);
  });

  it('ignora AreaProgress ausente, 101, 0 y no entero', () => {
    const worlds = parseRogueAreas([
      { RogueAreaID: 100, Difficulty: 1 },
      { RogueAreaID: 1001, AreaProgress: 101, Difficulty: 1 },
      { RogueAreaID: 1002, AreaProgress: 0, Difficulty: 1 },
      { RogueAreaID: 1003, AreaProgress: 2.5, Difficulty: 1 },
      { RogueAreaID: 1004, AreaProgress: '2', Difficulty: 1 },
    ]);
    expect(worlds).toEqual([]);
  });

  it('parsea ids sin repetir y deja en jefes el id que está en ambos mapas', () => {
    const [world] = parseRogueAreas([
      {
        RogueAreaID: 10,
        AreaProgress: 1,
        Difficulty: 1,
        DisplayMonsterMap: { '1001': 1, '1002': 1, abc: 1 },
        DisplayMonsterMap2: { '1002': 1, '2001': 1, '2002': 1 },
      },
    ]);
    expect(world.bossIds).toEqual([1001, 1002]);
    expect(world.featuredIds).toEqual([2001, 2002]);
  });

  it('tolera filas basura y entradas que no son array', () => {
    expect(parseRogueAreas(null)).toEqual([]);
    expect(parseRogueAreas({})).toEqual([]);
    expect(
      parseRogueAreas([
        null,
        'x',
        5,
        {},
        { RogueAreaID: 'a', AreaProgress: 1, Difficulty: 1 },
        { RogueAreaID: 1, AreaProgress: 1 },
      ]),
    ).toEqual([]);
  });
});

describe('simulatedWorldName', () => {
  it('no repite el nombre genérico "Mundo N"', () => {
    expect(simulatedWorldName(3, 'Mundo 3')).toBe('Universo Simulado: Mundo 3');
    expect(simulatedWorldName(3, '  <b>mundo  3</b> ')).toBe(
      'Universo Simulado: Mundo 3',
    );
  });

  it('agrega el nombre propio si existe', () => {
    expect(simulatedWorldName(3, 'Las Zonas')).toBe(
      'Universo Simulado: Mundo 3 — Las Zonas',
    );
  });

  it('funciona sin nombre del juego', () => {
    expect(simulatedWorldName(3, null)).toBe('Universo Simulado: Mundo 3');
    expect(simulatedWorldName(3, '  ')).toBe('Universo Simulado: Mundo 3');
  });
});

describe('worldFromComeFrom', () => {
  it('reconoce el mundo en el texto de obtención', () => {
    expect(
      worldFromComeFrom(
        'Dispositivo de inmersión del Mundo 3 del Universo Simulado',
      ),
    ).toBe(3);
    expect(
      worldFromComeFrom('RECOMPENSA DEL MUNDO  7  DEL UNIVERSO SIMULADO'),
    ).toBe(7);
  });

  it('devuelve null si no hay mundo', () => {
    expect(worldFromComeFrom('De enemigos en el Universo Simulado')).toBeNull();
    expect(
      worldFromComeFrom('Recompensa de puntos del Universo Simulado'),
    ).toBeNull();
    expect(worldFromComeFrom('Mundo 0 del Universo Simulado')).toBeNull();
  });
});

describe('isSimulatedUniverseEnemySource', () => {
  it('compara sin mayúsculas ni espacios en los bordes', () => {
    expect(
      isSimulatedUniverseEnemySource(SIMULATED_UNIVERSE_ENEMY_SOURCE),
    ).toBe(true);
    expect(
      isSimulatedUniverseEnemySource('  de enemigos en el universo simulado '),
    ).toBe(true);
    expect(
      isSimulatedUniverseEnemySource(
        'Recompensa de puntos del Universo Simulado',
      ),
    ).toBe(false);
  });
});

describe('linkSimulatedUniverseItems', () => {
  const worlds = [
    { world: 1, domainId: 201, enemyIds: [11, 12] },
    { world: 2, domainId: 202, enemyIds: [21] },
    { world: 3, domainId: 203, enemyIds: [31, 32] },
  ];
  const enemyDrops = new Map<number, Set<number>>([
    [12, new Set([900, 901])],
    [32, new Set([900])],
    [21, new Set([902])],
  ]);

  it('regla a: enlaza por el texto del mundo', () => {
    const result = linkSimulatedUniverseItems({
      worlds,
      items: [
        {
          id: 1,
          comeFrom: [
            'Dispositivo de inmersión del Mundo 3 del Universo Simulado',
          ],
        },
        { id: 2, comeFrom: ['Dispositivo del Mundo 9 del Universo Simulado'] },
      ],
      enemyDrops,
    });
    expect(result.links).toEqual([{ domainId: 203, itemId: 1 }]);
    expect(result.byWorldText).toBe(1);
    expect(result.byEnemies).toBe(0);
  });

  it('regla b: solo los mundos cuyos enemigos sueltan el ítem', () => {
    const result = linkSimulatedUniverseItems({
      worlds,
      items: [{ id: 900, comeFrom: [SIMULATED_UNIVERSE_ENEMY_SOURCE] }],
      enemyDrops,
    });
    expect(result.links).toEqual([
      { domainId: 201, itemId: 900 },
      { domainId: 203, itemId: 900 },
    ]);
    expect(result.byEnemies).toBe(2);
    expect(result.byWorldText).toBe(0);
  });

  it('no inventa enlaces si ningún enemigo suelta el ítem', () => {
    const result = linkSimulatedUniverseItems({
      worlds,
      items: [{ id: 999, comeFrom: [SIMULATED_UNIVERSE_ENEMY_SOURCE] }],
      enemyDrops,
    });
    expect(result).toEqual({ links: [], byWorldText: 0, byEnemies: 0 });
  });

  it('otras fuentes y comeFrom null no enlazan', () => {
    const result = linkSimulatedUniverseItems({
      worlds,
      items: [
        { id: 900, comeFrom: ['Recompensa de puntos del Universo Simulado'] },
        { id: 901, comeFrom: null },
      ],
      enemyDrops,
    });
    expect(result.links).toEqual([]);
  });

  it('deduplica, cuenta por regla y ordena por dominio e ítem', () => {
    const result = linkSimulatedUniverseItems({
      worlds,
      items: [
        {
          id: 900,
          comeFrom: [
            SIMULATED_UNIVERSE_ENEMY_SOURCE,
            'Del Mundo 1 del Universo Simulado',
            'Del Mundo 1 del Universo Simulado',
          ],
        },
        { id: 901, comeFrom: [SIMULATED_UNIVERSE_ENEMY_SOURCE] },
      ],
      enemyDrops,
    });
    expect(result.links).toEqual([
      { domainId: 201, itemId: 900 },
      { domainId: 201, itemId: 901 },
      { domainId: 203, itemId: 900 },
    ]);
    // 900 en el mundo 1 sale por ambas reglas: cuenta en byWorldText.
    expect(result.byWorldText).toBe(1);
    expect(result.byEnemies).toBe(2);
  });
});

describe('parseWorldImages', () => {
  const WORLD_1 = `{{Domain Infobox
|title         = World 1
|image         = Simulated Universe World 1.png
|type          = Simulated Universe
|type2         = World
|boss          = Ice Out of Space; Blaze Out of Space
|recLevel      = 16
}}
'''World 1''' is a [[Simulated Universe/Worlds#Worlds|World]] in the Simulated Universe.`;

  it('lee la imagen del infobox con el número del title', () => {
    const images = parseWorldImages(
      new Map([['Simulated Universe/Worlds/World 1', WORLD_1]]),
    );
    expect(images.get(1)).toBe('Simulated Universe World 1.png');
  });

  it('ignora las páginas sin infobox', () => {
    const images = parseWorldImages(
      new Map([
        ['Simulated Universe/Worlds/World 2', "'''World 2''' sin infobox."],
      ]),
    );
    expect(images.size).toBe(0);
  });

  it('usa el título de la página si el title del infobox no sirve', () => {
    const wikitext = `{{Domain Infobox
|title = The Frozen World
|image = World3.png
}}`;
    const images = parseWorldImages(
      new Map([['Simulated Universe/Worlds/World 3', wikitext]]),
    );
    expect(images.get(3)).toBe('World3.png');
  });

  it('ignora la página si ningún título da un mundo', () => {
    const wikitext = `{{Domain Infobox
|title = Frozen World
|image = X.png
}}`;
    expect(parseWorldImages(new Map([['Frozen World', wikitext]])).size).toBe(
      0,
    );
  });

  it('normaliza guiones bajos y prefijo File: del archivo', () => {
    const wikitext = `{{Domain Infobox
|title = World 4
|image = File:simulated_universe_World_4.png
}}`;
    const images = parseWorldImages(new Map([['World 4', wikitext]]));
    expect(images.get(4)).toBe('Simulated universe World 4.png');
  });

  it('si dos páginas dan el mismo mundo gana la primera', () => {
    const page = (image: string) => `{{Domain Infobox
|title = World 1
|image = ${image}
}}`;
    const images = parseWorldImages(
      new Map([
        ['Worlds/World 1', page('A.png')],
        ['Otra/World 1', page('B.png')],
      ]),
    );
    expect(images.get(1)).toBe('A.png');
  });
});
