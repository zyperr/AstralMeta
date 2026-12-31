import {
  catalogoDeFixture,
  cuerpoDe,
  personajesDeEnka,
} from './catalogo-fixture.fake-spec.js';
import type { CatalogoDatos } from './catalogo-juego.js';
import {
  ascensionMinima,
  validarBuild,
  type CuerpoBuild,
  type CuerpoReliquia,
} from './validar-build.js';

const RUAN_MEI = 1303;
const SEELE = 1102;
const TRAZACAMINOS = 8005;

let catalogo: CatalogoDatos;
beforeEach(() => {
  catalogo = catalogoDeFixture();
});

/** Un cuerpo válido para Ruan Mei, con una pieza de cabeza de 5 estrellas. */
const cuerpo = (extra: Partial<CuerpoBuild> = {}): CuerpoBuild => ({
  nivel: 80,
  ...extra,
});
const cabeza = (extra: Partial<CuerpoReliquia> = {}): CuerpoReliquia => ({
  ranura: 'HEAD',
  id: 61151,
  nivel: 15,
  principal: 1,
  substats: [{ afijoId: 5, cantidad: 1, mejoras: 1 }],
  ...extra,
});

const errores = (id: number, c: CuerpoBuild) => {
  const r = validarBuild(id, c, catalogo);
  if (r.tipo !== 'invalida') throw new Error(`se esperaba invalida: ${r.tipo}`);
  return r.errores;
};
const campos = (id: number, c: CuerpoBuild) =>
  errores(id, c).map((e) => e.campo);
const personaje = (id: number, c: CuerpoBuild) => {
  const r = validarBuild(id, c, catalogo);
  if (r.tipo !== 'ok') {
    throw new Error(`se esperaba ok: ${JSON.stringify(r)}`);
  }
  return r.personaje;
};

describe('validarBuild: los 8 personajes de enka-showcase.json', () => {
  it.each(personajesDeEnka().map((p) => [p.character_id, p] as const))(
    'acepta al personaje %i sin errores y lo devuelve igual',
    (_id, p) => {
      const r = validarBuild(p.character_id, cuerpoDe(p), catalogo);

      expect(r.tipo).toBe('ok');
      if (r.tipo !== 'ok') return;
      expect(r.personaje).toEqual({
        ...p,
        traces: [...p.traces].sort((a, b) => a.point_id - b.point_id),
      });
    },
  );
});

describe('validarBuild: personaje', () => {
  it('uno que no está en el catálogo es personaje_desconocido', () => {
    expect(validarBuild(9999, cuerpo(), catalogo)).toEqual({
      tipo: 'personaje_desconocido',
    });
  });

  it('el Trazacaminos par no está en el catálogo: va por su id impar', () => {
    expect(validarBuild(TRAZACAMINOS + 1, cuerpo(), catalogo).tipo).toBe(
      'personaje_desconocido',
    );
  });
});

describe('validarBuild: solo el nivel es obligatorio (R28)', () => {
  it('completa los valores que faltan', () => {
    const p = personaje(RUAN_MEI, cuerpo({ nivel: 21 }));

    expect(p).toEqual({
      character_id: RUAN_MEI,
      variant_id: RUAN_MEI,
      level: 21,
      promotion: 1,
      eidolon: 0,
      enhanced_id: null,
      traces: [
        { point_id: 1303001, level: 1 },
        { point_id: 1303002, level: 1 },
        { point_id: 1303003, level: 1 },
        { point_id: 1303004, level: 1 },
        { point_id: 1303007, level: 1 },
      ],
      light_cone_id: null,
      light_cone_level: null,
      light_cone_promotion: null,
      light_cone_superimposition: null,
      relics: [],
    });
  });

  it('la ascensión por defecto es la menor que admite el nivel', () => {
    expect(
      [1, 20, 21, 30, 31, 40, 60, 70, 71, 80].map(ascensionMinima),
    ).toEqual([0, 0, 1, 1, 2, 2, 4, 5, 6, 6]);
  });
});

describe('validarBuild: varianteId', () => {
  it('el Trazacaminos admite el mismo id o el par siguiente', () => {
    expect(
      personaje(TRAZACAMINOS, cuerpo({ varianteId: TRAZACAMINOS })).variant_id,
    ).toBe(TRAZACAMINOS);
    expect(
      personaje(TRAZACAMINOS, cuerpo({ varianteId: TRAZACAMINOS + 1 }))
        .variant_id,
    ).toBe(TRAZACAMINOS + 1);
  });

  it('otro id del Trazacaminos, o cualquier otro del resto, se rechaza', () => {
    expect(
      campos(TRAZACAMINOS, cuerpo({ varianteId: TRAZACAMINOS + 2 })),
    ).toEqual(['varianteId']);
    expect(campos(RUAN_MEI, cuerpo({ varianteId: RUAN_MEI + 1 }))).toEqual([
      'varianteId',
    ]);
  });
});

describe('validarBuild: nivel y ascensión', () => {
  it.each([
    [1, 0],
    [20, 0],
    [20, 1],
    [30, 1],
    [30, 2],
    [60, 5],
    [70, 5],
    [70, 6],
    [80, 6],
  ])('nivel %i con ascensión %i es posible', (nivel, ascension) => {
    expect(personaje(RUAN_MEI, cuerpo({ nivel, ascension })).promotion).toBe(
      ascension,
    );
  });

  it.each([
    [21, 0],
    [19, 1],
    [31, 1],
    [29, 2],
    [69, 6],
    [80, 5],
  ])(
    'nivel %i con ascensión %i se rechaza en ascension',
    (nivel, ascension) => {
      expect(errores(RUAN_MEI, cuerpo({ nivel, ascension }))).toEqual([
        {
          campo: 'ascension',
          mensaje: expect.stringContaining(`ascensión ${ascension}`),
        },
      ]);
    },
  );

  it('el nivel fuera de 1 a 80 se rechaza en nivel', () => {
    expect(campos(RUAN_MEI, cuerpo({ nivel: 81 }))).toEqual(['nivel']);
    expect(campos(RUAN_MEI, cuerpo({ nivel: 0 }))).toEqual(['nivel']);
  });

  it('el Eidolón va de 0 a 6', () => {
    expect(personaje(RUAN_MEI, cuerpo({ eidolon: 6 })).eidolon).toBe(6);
    expect(campos(RUAN_MEI, cuerpo({ eidolon: 7 }))).toEqual(['eidolon']);
  });
});

describe('validarBuild: ascension null cuenta como ausente', () => {
  it('en el personaje usa la ascensión mínima, igual que eidolon null usa 0', () => {
    const p = personaje(
      RUAN_MEI,
      cuerpo({ nivel: 45, ascension: null, eidolon: null }),
    );

    expect(p).toMatchObject({ promotion: 3, eidolon: 0 });
    expect(personaje(RUAN_MEI, cuerpo({ nivel: 45 }))).toEqual(p);
  });

  it('en el cono usa la ascensión mínima', () => {
    const conAusente = personaje(
      RUAN_MEI,
      cuerpo({ conoDeLuz: { id: 21018, nivel: 45 } }),
    );
    const conNull = personaje(
      RUAN_MEI,
      cuerpo({ conoDeLuz: { id: 21018, nivel: 45, ascension: null } }),
    );

    expect(conNull.light_cone_promotion).toBe(3);
    expect(conNull).toEqual(conAusente);
  });
});

describe('validarBuild: mejoradoId', () => {
  it('1 vale solo si el personaje tiene nodos mejorados', () => {
    expect(personaje(SEELE, cuerpo({ mejoradoId: 1 })).enhanced_id).toBe(1);
    expect(campos(RUAN_MEI, cuerpo({ mejoradoId: 1 }))).toEqual(['mejoradoId']);
  });

  it('cualquier otro valor se rechaza', () => {
    expect(campos(SEELE, cuerpo({ mejoradoId: 2 }))).toEqual(['mejoradoId']);
  });

  it('la versión mejorada guarda solo los nodos iniciales de su versión', () => {
    const p = personaje(SEELE, cuerpo({ mejoradoId: 1 }));

    expect(p.traces.map((t) => t.point_id)).toEqual([
      11102001, 11102002, 11102003, 11102004, 11102007,
    ]);
  });
});

describe('validarBuild: trazas', () => {
  const traza = (pointId: number, nivel = 1) => ({ pointId, nivel });

  it('una de otro personaje se rechaza en trazas.<id>', () => {
    expect(campos(RUAN_MEI, cuerpo({ trazas: [traza(1102001)] }))).toEqual([
      'trazas.1102001',
    ]);
  });

  it('una de la versión mejorada no vale en la base, ni al revés', () => {
    expect(campos(SEELE, cuerpo({ trazas: [traza(11102001)] }))).toEqual([
      'trazas.11102001',
    ]);
    expect(
      campos(SEELE, cuerpo({ mejoradoId: 1, trazas: [traza(1102001)] })),
    ).toEqual(['trazas.1102001']);
  });

  it('repetida se rechaza', () => {
    expect(
      campos(RUAN_MEI, cuerpo({ trazas: [traza(1303001), traza(1303001)] })),
    ).toEqual(['trazas.1303001']);
  });

  it('el nivel va de 1 al máximo del nodo', () => {
    expect(
      personaje(RUAN_MEI, cuerpo({ trazas: [traza(1303001, 6)] })).traces,
    ).toContainEqual({ point_id: 1303001, level: 6 });
    expect(campos(RUAN_MEI, cuerpo({ trazas: [traza(1303001, 7)] }))).toEqual([
      'trazas.1303001',
    ]);
    expect(campos(RUAN_MEI, cuerpo({ trazas: [traza(1303001, 0)] }))).toEqual([
      'trazas.1303001',
    ]);
  });

  it('el nivel pide la ascensión de levels[n - 1]', () => {
    // El nivel 2 de la básica pide ascensión 2.
    expect(
      campos(
        RUAN_MEI,
        cuerpo({ nivel: 20, ascension: 0, trazas: [traza(1303001, 2)] }),
      ),
    ).toEqual(['trazas.1303001']);
    expect(
      personaje(
        RUAN_MEI,
        cuerpo({ nivel: 30, ascension: 2, trazas: [traza(1303001, 2)] }),
      ).traces,
    ).toContainEqual({ point_id: 1303001, level: 2 });
  });

  it('un nodo que pide nivel de personaje lo exige', () => {
    // 1102209 pide nivel 75 y a 1102208 (A6); se manda con su previa.
    const trazas = [traza(1102103), traza(1102208), traza(1102209)];

    expect(campos(SEELE, cuerpo({ nivel: 70, ascension: 6, trazas }))).toEqual([
      'trazas.1102209',
    ]);
    expect(
      personaje(SEELE, cuerpo({ nivel: 75, ascension: 6, trazas })).traces,
    ).toContainEqual({ point_id: 1102209, level: 1 });
  });

  it('una traza necesita sus previas', () => {
    expect(
      campos(
        SEELE,
        cuerpo({ nivel: 40, ascension: 2, trazas: [traza(1102202)] }),
      ),
    ).toEqual(['trazas.1102202']);
    expect(
      personaje(
        SEELE,
        cuerpo({
          nivel: 40,
          ascension: 2,
          trazas: [traza(1102101), traza(1102202)],
        }),
      ).traces.map((t) => t.point_id),
    ).toEqual([1102001, 1102002, 1102003, 1102004, 1102007, 1102101, 1102202]);
  });

  it('las iniciales que no llegan se guardan en nivel 1; las que llegan conservan su nivel', () => {
    const p = personaje(RUAN_MEI, cuerpo({ trazas: [traza(1303002, 5)] }));

    expect(p.traces).toEqual([
      { point_id: 1303001, level: 1 },
      { point_id: 1303002, level: 5 },
      { point_id: 1303003, level: 1 },
      { point_id: 1303004, level: 1 },
      { point_id: 1303007, level: 1 },
    ]);
  });
});

describe('validarBuild: cono de luz', () => {
  const cono = (extra: Record<string, unknown> = {}) => ({
    id: 21018,
    nivel: 80,
    ...extra,
  });

  it('completa ascensión y superposición', () => {
    const p = personaje(RUAN_MEI, cuerpo({ conoDeLuz: cono({ nivel: 30 }) }));

    expect(p).toMatchObject({
      light_cone_id: 21018,
      light_cone_level: 30,
      light_cone_promotion: 1,
      light_cone_superimposition: 1,
    });
  });

  it('null o ausente deja el cono vacío', () => {
    expect(personaje(RUAN_MEI, cuerpo({ conoDeLuz: null })).light_cone_id).toBe(
      null,
    );
  });

  it('uno que no está en el catálogo se rechaza diciendo cuál', () => {
    expect(
      errores(RUAN_MEI, cuerpo({ conoDeLuz: cono({ id: 29999 }) })),
    ).toEqual([
      { campo: 'conoDeLuz.id', mensaje: expect.stringContaining('29999') },
    ]);
  });

  it('de otra vía se rechaza', () => {
    // Sin el nombre del personaje: el del Trazacaminos es la marca `{NICKNAME}` del juego.
    expect(
      errores(RUAN_MEI, cuerpo({ conoDeLuz: cono({ id: 21010 }) })),
    ).toEqual([
      {
        campo: 'conoDeLuz.id',
        mensaje: 'El cono de luz 21010 es de otra vía que este personaje.',
      },
    ]);
  });

  it('el nivel debe caber en la ascensión', () => {
    expect(
      campos(
        RUAN_MEI,
        cuerpo({ conoDeLuz: cono({ nivel: 80, ascension: 5 }) }),
      ),
    ).toEqual(['conoDeLuz.ascension']);
  });

  it('la superposición va de 1 a 5', () => {
    expect(
      personaje(RUAN_MEI, cuerpo({ conoDeLuz: cono({ superposicion: 5 }) }))
        .light_cone_superimposition,
    ).toBe(5);
    expect(
      campos(RUAN_MEI, cuerpo({ conoDeLuz: cono({ superposicion: 6 }) })),
    ).toEqual(['conoDeLuz.superposicion']);
    expect(
      campos(RUAN_MEI, cuerpo({ conoDeLuz: cono({ superposicion: 0 }) })),
    ).toEqual(['conoDeLuz.superposicion']);
  });
});

describe('validarBuild: reliquias', () => {
  const con = (...reliquias: CuerpoReliquia[]) => cuerpo({ reliquias });

  it('guarda las piezas ordenadas por ranura', () => {
    const p = personaje(
      RUAN_MEI,
      con(cabeza({ ranura: 'HAND', id: 61152, principal: 1 }), cabeza()),
    );

    expect(p.relics.map((r) => r.slot)).toEqual(['HEAD', 'HAND']);
    expect(p.relics[0]).toEqual({
      slot: 'HEAD',
      relic_id: 61151,
      level: 15,
      main_affix_id: 1,
      sub_affixes: [{ affix_id: 5, count: 1, steps: 1 }],
    });
  });

  it('una pieza sin substats se acepta (carga incompleta)', () => {
    expect(
      personaje(RUAN_MEI, con(cabeza({ substats: undefined }))).relics[0]
        .sub_affixes,
    ).toEqual([]);
  });

  it('dos piezas en la misma ranura se rechazan', () => {
    expect(campos(RUAN_MEI, con(cabeza(), cabeza()))).toEqual([
      'reliquias.HEAD',
    ]);
  });

  it('una pieza que no está en el catálogo se rechaza diciendo cuál', () => {
    expect(errores(RUAN_MEI, con(cabeza({ id: 69999 })))).toEqual([
      { campo: 'reliquias.HEAD.id', mensaje: expect.stringContaining('69999') },
    ]);
  });

  it('el tipo de la pieza es la ranura', () => {
    expect(
      campos(RUAN_MEI, con(cabeza({ ranura: 'HAND', principal: 1 }))),
    ).toEqual(['reliquias.HAND.id']);
  });

  it.each([
    [61151, 15, true],
    [61151, 16, false],
    [51153, 12, true],
    [51153, 13, false],
  ])('la pieza %i admite hasta el nivel %i: %s', (id, nivel, valida) => {
    const ranura = id === 61151 ? 'HEAD' : 'BODY';
    const r = validarBuild(
      RUAN_MEI,
      con(cabeza({ id, ranura, nivel, principal: 1, substats: [] })),
      catalogo,
    );

    expect(r.tipo === 'ok').toBe(valida);
    if (!valida)
      expect(r).toMatchObject({
        errores: [{ campo: `reliquias.${ranura}.nivel` }],
      });
  });

  it('el stat principal tiene que ser el del grupo de esa pieza', () => {
    // El grupo 52 (manos) tiene ATQ plano: 1; el 51 (cabeza) tiene PV: 1; el afijo 2 no existe en ninguno.
    expect(campos(RUAN_MEI, con(cabeza({ principal: 2 })))).toEqual([
      'reliquias.HEAD.principal',
    ]);
  });

  it('piezas de 4 estrellas con grupo propio usan el suyo', () => {
    // 51153 es el cuerpo de 4 estrellas: su grupo (43) no tiene el afijo 5 del cuerpo de 5 estrellas.
    expect(
      campos(
        RUAN_MEI,
        con(
          cabeza({
            ranura: 'BODY',
            id: 51153,
            nivel: 12,
            principal: 5,
            substats: [],
          }),
        ),
      ),
    ).toEqual(['reliquias.BODY.principal']);
    expect(
      personaje(
        RUAN_MEI,
        con(
          cabeza({
            ranura: 'BODY',
            id: 51153,
            nivel: 12,
            principal: 4,
            substats: [],
          }),
        ),
      ).relics,
    ).toHaveLength(1);
  });

  it('un substat tiene que pertenecer al grupo de la pieza', () => {
    expect(
      errores(
        RUAN_MEI,
        con(cabeza({ substats: [{ afijoId: 99, cantidad: 1, mejoras: 0 }] })),
      ),
    ).toEqual([
      {
        campo: 'reliquias.HEAD.substats.99',
        mensaje: expect.stringContaining('99'),
      },
    ]);
  });

  it('un substat repetido se rechaza', () => {
    expect(
      campos(
        RUAN_MEI,
        con(
          cabeza({
            substats: [
              { afijoId: 5, cantidad: 1, mejoras: 0 },
              { afijoId: 5, cantidad: 1, mejoras: 0 },
            ],
          }),
        ),
      ),
    ).toEqual(['reliquias.HEAD.substats.5']);
  });

  it('un substat no puede repetir la propiedad del principal, aunque el principal termine en Base', () => {
    // Cuerpo de 5 estrellas con PROB. CRIT (CriticalChanceBase, afijo 4); el substat 8 es CriticalChance.
    expect(
      campos(
        RUAN_MEI,
        con(
          cabeza({
            ranura: 'BODY',
            id: 61103,
            nivel: 0,
            principal: 4,
            substats: [{ afijoId: 8, cantidad: 1, mejoras: 0 }],
          }),
        ),
      ),
    ).toEqual(['reliquias.BODY.substats.8']);
  });

  it('las mejoras de un substat van de 0 a step_num × cantidad', () => {
    const sub = (cantidad: number, mejoras: number) =>
      con(cabeza({ substats: [{ afijoId: 5, cantidad, mejoras }] }));

    expect(personaje(RUAN_MEI, sub(1, 2)).relics).toHaveLength(1);
    expect(campos(RUAN_MEI, sub(1, 3))).toEqual(['reliquias.HEAD.substats.5']);
    expect(personaje(RUAN_MEI, sub(3, 6)).relics).toHaveLength(1);
    expect(campos(RUAN_MEI, sub(3, 7))).toEqual(['reliquias.HEAD.substats.5']);
    expect(campos(RUAN_MEI, sub(1, -1))).toEqual(['reliquias.HEAD.substats.5']);
  });

  it('una cantidad 0 se rechaza en el substat, sin otros errores', () => {
    expect(
      errores(
        RUAN_MEI,
        con(cabeza({ substats: [{ afijoId: 5, cantidad: 0, mejoras: 0 }] })),
      ),
    ).toEqual([
      {
        campo: 'reliquias.HEAD.substats.5',
        mensaje: expect.stringContaining('1 o más'),
      },
    ]);
  });

  describe('el tope de mejoras es exacto', () => {
    const subs = (...cantidades: number[]) =>
      [5, 8, 9, 12, 2].slice(0, cantidades.length).map((afijoId, i) => ({
        afijoId,
        cantidad: cantidades[i],
        mejoras: 0,
      }));
    const pieza = (nivel: number, ...cantidades: number[]) =>
      con(cabeza({ nivel, substats: subs(...cantidades) }));

    it('5 estrellas a +15: 4 substats y 5 mejoras sobre las apariciones iniciales', () => {
      expect(personaje(RUAN_MEI, pieza(15, 6, 1, 1, 1)).relics).toHaveLength(1);
      expect(personaje(RUAN_MEI, pieza(15, 2, 2, 2, 2)).relics).toHaveLength(1);
      expect(campos(RUAN_MEI, pieza(15, 6, 2, 1, 1))).toEqual([
        'reliquias.HEAD.substats',
      ]);
    });

    it('a +0 una pieza de 5 estrellas no tiene mejoras', () => {
      expect(personaje(RUAN_MEI, pieza(0, 1, 1, 1, 1)).relics).toHaveLength(1);
      expect(campos(RUAN_MEI, pieza(0, 2, 1, 1, 1))).toEqual([
        'reliquias.HEAD.substats',
      ]);
    });

    it('se suma una mejora cada 3 niveles', () => {
      expect(personaje(RUAN_MEI, pieza(3, 2, 1, 1, 1)).relics).toHaveLength(1);
      expect(campos(RUAN_MEI, pieza(2, 2, 1, 1, 1))).toEqual([
        'reliquias.HEAD.substats',
      ]);
    });

    it('nunca más de 4 substats', () => {
      expect(campos(RUAN_MEI, pieza(15, 1, 1, 1, 1, 1))).toEqual([
        'reliquias.HEAD.substats',
      ]);
    });

    it('una pieza de 4 estrellas empieza con una aparición menos', () => {
      const cuerpo4 = (nivel: number, ...cantidades: number[]) =>
        con(
          cabeza({
            ranura: 'BODY',
            id: 51153,
            nivel,
            principal: 4,
            substats: [5, 8, 9, 12]
              .slice(0, cantidades.length)
              .map((afijoId, i) => ({
                afijoId: afijoId === 8 ? 10 : afijoId,
                cantidad: cantidades[i],
                mejoras: 0,
              })),
          }),
        );

      // Con 4 y grupo 4, el principal es CriticalChanceBase: sin substat de CRIT (afijo 8).
      expect(personaje(RUAN_MEI, cuerpo4(12, 4, 1, 1, 1)).relics).toHaveLength(
        1,
      );
      expect(campos(RUAN_MEI, cuerpo4(12, 5, 1, 1, 1))).toEqual([
        'reliquias.BODY.substats',
      ]);
      expect(campos(RUAN_MEI, cuerpo4(0, 1, 1, 1, 1))).toEqual([
        'reliquias.BODY.substats',
      ]);
    });
  });
});

describe('validarBuild: todos los problemas juntos', () => {
  it('devuelve cada error con su campo, sin cortar en el primero', () => {
    const r = errores(
      RUAN_MEI,
      cuerpo({
        nivel: 80,
        ascension: 5,
        eidolon: 9,
        conoDeLuz: { id: 29999, nivel: 1 },
        reliquias: [
          cabeza({ id: 69999 }),
          cabeza({ ranura: 'HAND', id: 61152, principal: 99 }),
        ],
      }),
    );

    expect(r.map((e) => e.campo)).toEqual([
      'ascension',
      'eidolon',
      'conoDeLuz.id',
      'reliquias.HEAD.id',
      'reliquias.HAND.principal',
    ]);
    for (const e of r) expect(e.mensaje.length).toBeGreaterThan(0);
  });
});
