import request from 'supertest';
import {
  AHORA,
  avanzar,
  CAT,
  Entorno,
  reliquiaEnka,
  UID,
  type Usuario,
} from './player-characters.fake-spec.js';

let e: Entorno;
let ana: Usuario;
let beto: Usuario;

beforeEach(async () => {
  Entorno.preparar();
  e = await Entorno.crear();
  ana = await e.usuario('ana@ejemplo.com');
  beto = await e.usuario('beto@ejemplo.com');
});

afterEach(async () => {
  await e.cerrar();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const COMPLETO = {
  nivel: 80,
  ascension: 6,
  eidolon: 2,
  trazas: [{ pointId: 1001001, nivel: 1 }],
  conoDeLuz: { id: CAT.cono, nivel: 80, ascension: 6, superposicion: 1 },
  reliquias: [
    {
      ranura: 'HEAD',
      id: CAT.pieza,
      nivel: 15,
      principal: 1,
      substats: [
        { afijoId: 3, cantidad: 2, mejoras: 3 },
        { afijoId: 7, cantidad: 1, mejoras: 2 },
      ],
    },
  ],
};

const guardar = (u: Usuario, id: number, cuerpo: unknown) =>
  e.put(`/player-characters/${id}`, u).send(cuerpo as object);

describe('PUT /player-characters/:characterId (R27, R28, R31, R32)', () => {
  it('agrega un personaje sin UID vinculado: 200 con la vista completa, sin caché', async () => {
    const respuesta = await guardar(ana, CAT.personaje, COMPLETO);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      personaje: {
        characterId: CAT.personaje,
        varianteId: CAT.personaje,
        origen: 'manual',
        creadoEn: AHORA.toISOString(),
        actualizadoEn: AHORA.toISOString(),
        sinDatos: false,
        nombre: 'Marzo 7th',
        rareza: 4,
        via: 'Preservación',
        elemento: 'Hielo',
        imagen: {
          icono: 'marzo-icon',
          vista: 'marzo-preview',
          retrato: 'marzo-portrait',
        },
        nivel: 80,
        ascension: 6,
        eidolon: 2,
        mejoradoId: null,
        trazas: [{ pointId: 1001001, nivel: 1 }],
        conoDeLuz: {
          id: CAT.cono,
          sinDatos: false,
          nombre: 'Cono de prueba',
          rareza: 5,
          via: 'Preservación',
          imagen: {
            icono: 'cono-icon',
            vista: 'cono-preview',
            retrato: 'cono-portrait',
          },
          nivel: 80,
          ascension: 6,
          superposicion: 1,
        },
        reliquias: [
          {
            ranura: 'HEAD',
            id: CAT.pieza,
            sinDatos: false,
            nombre: 'Casco de prueba',
            rareza: 5,
            icono: 'pieza-icon',
            nivel: 15,
            set: {
              id: CAT.setId,
              nombre: 'Set de prueba',
              icono: 'set-icon',
              esPlanar: false,
            },
            principal: {
              afijoId: 1,
              sinDatos: false,
              propiedad: 'HPDelta',
              nombre: 'PV',
              valor: 100 + 10 * 15,
              esPorcentaje: false,
            },
            substats: [
              {
                afijoId: 3,
                sinDatos: false,
                propiedad: 'AttackAddedRatio',
                nombre: 'ATQ',
                valor: 0.03 * 2 + 0.005 * 3,
                esPorcentaje: true,
                cantidad: 2,
                mejoras: 3,
              },
              {
                afijoId: 7,
                sinDatos: false,
                propiedad: 'SpeedDelta',
                nombre: 'VEL',
                valor: 2 * 1 + 0.3 * 2,
                esPorcentaje: false,
                cantidad: 1,
                mejoras: 2,
              },
            ],
          },
        ],
      },
    });
    expect(e.repo.cuentas).toEqual([]);
    expect(e.repo.personajesGuardados).toHaveLength(1);
    expect(e.repo.personajesGuardados[0]).toMatchObject({
      user_id: ana.id,
      character_id: CAT.personaje,
      source: 'manual',
    });
    expect(e.repo.personajesGuardados[0].relics.map((r) => r.source)).toEqual([
      'manual',
    ]);
  });

  it('con solo el nivel completa el resto (R28) y queda en la lista', async () => {
    const respuesta = await guardar(ana, CAT.personaje, { nivel: 20 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.personaje).toMatchObject({
      nivel: 20,
      ascension: 0,
      eidolon: 0,
      mejoradoId: null,
      trazas: [{ pointId: 1001001, nivel: 1 }],
      conoDeLuz: null,
      reliquias: [],
    });
    const lista = await e.get('/player-characters', ana);
    expect(lista.body.personajes).toEqual([respuesta.body.personaje]);
  });

  it('editar uno de Enka lo pasa a manual, conserva creadoEn y reemplaza las reliquias', async () => {
    const creado = new Date('2026-01-01T00:00:00.000Z');
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.personaje,
      created_at: creado,
      updated_at: new Date('2026-02-01T00:00:00.000Z'),
      relics: [
        { id: 'r1', source: 'enka', ...reliquiaEnka('HEAD') },
        {
          id: 'r2',
          source: 'enka',
          ...reliquiaEnka('HEAD', {
            slot: 'HAND',
            relic_id: CAT.piezaMano,
          }),
        },
      ],
    });

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 40,
      reliquias: [{ ranura: 'HEAD', id: CAT.pieza, nivel: 0, principal: 1 }],
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.personaje).toMatchObject({
      origen: 'manual',
      creadoEn: creado.toISOString(),
      actualizadoEn: AHORA.toISOString(),
      nivel: 40,
      eidolon: 0,
      conoDeLuz: null,
    });
    expect(respuesta.body.personaje.reliquias).toHaveLength(1);
    expect(e.repo.personajesGuardados).toHaveLength(1);
    const [guardado] = e.repo.personajesGuardados;
    expect(guardado.source).toBe('manual');
    expect(guardado.relics.map((r) => [r.slot, r.source])).toEqual([
      ['HEAD', 'manual'],
    ]);
  });

  it('repetir el mismo pedido da el mismo resultado', async () => {
    const primera = await guardar(ana, CAT.personaje, COMPLETO);
    const despues = e.repo.estado();
    const segunda = await guardar(ana, CAT.personaje, COMPLETO);

    expect(segunda.status).toBe(200);
    expect(segunda.body).toEqual(primera.body);
    expect(e.repo.estado().personajes).toHaveLength(1);
    expect(
      e.repo.estado().personajes[0].relics.map((r) => [r.slot, r.relic_id]),
    ).toEqual(despues.personajes[0].relics.map((r) => [r.slot, r.relic_id]));
  });

  it('ascension null (del personaje y del cono) cuenta como ausente', async () => {
    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 45,
      ascension: null,
      conoDeLuz: { id: CAT.cono, nivel: 45, ascension: null },
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.personaje).toMatchObject({
      nivel: 45,
      ascension: 3,
      conoDeLuz: { nivel: 45, ascension: 3 },
    });
  });

  it('el Trazacaminos admite su variante femenina y usa sus imágenes', async () => {
    const respuesta = await guardar(ana, CAT.trazacaminos, {
      nivel: 1,
      varianteId: CAT.trazacaminos + 1,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.personaje).toMatchObject({
      characterId: CAT.trazacaminos,
      varianteId: CAT.trazacaminos + 1,
      imagen: { icono: 'mujer-icon' },
    });
  });

  it('no toca la cuenta de juego ni los personajes de otro usuario', async () => {
    await e.vincularYVerificar(ana, '700000001');
    const deBeto = e.repo.sembrar(beto.id, 'enka', {
      character_id: CAT.personaje,
    });
    const cuentas = structuredClone(e.repo.cuentas);

    const respuesta = await guardar(ana, CAT.personaje, { nivel: 50 });

    expect(respuesta.status).toBe(200);
    expect(e.repo.cuentas).toEqual(cuentas);
    expect(e.repo.personajesGuardados).toContainEqual(deBeto);
    expect(
      e.repo.personajesGuardados.filter(
        (p) => p.character_id === CAT.personaje,
      ),
    ).toHaveLength(2);
  });
});

describe('PUT /player-characters/:characterId: rechazos (R30)', () => {
  it('devuelve todos los problemas juntos, con el campo de cada uno, y no cambia nada', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    const antes = e.instantanea();

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 80,
      ascension: 5,
      conoDeLuz: { id: CAT.conoDesconocido, nivel: 1 },
      reliquias: [
        {
          ranura: 'HEAD',
          id: CAT.pieza,
          nivel: 15,
          principal: 99,
          substats: [{ afijoId: 3, cantidad: 1, mejoras: 9 }],
        },
        { ranura: 'HAND', id: CAT.pieza, nivel: 0, principal: 1 },
      ],
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      message: [
        'Con la ascensión 5 el nivel va de 60 a 70, y elegiste el 80.',
        `El cono de luz ${CAT.conoDesconocido} todavía no está en el catálogo, así que no se puede validar.`,
        'El stat principal 99 no es uno de los posibles para la pieza 61011.',
        'Las mejoras del substat 3 van de 0 a 2 (2 por cada aparición).',
        `La pieza ${CAT.pieza} es de la ranura HEAD, no de HAND.`,
      ],
      codigo: 'build_invalida',
      errores: [
        {
          campo: 'ascension',
          mensaje:
            'Con la ascensión 5 el nivel va de 60 a 70, y elegiste el 80.',
        },
        {
          campo: 'conoDeLuz.id',
          mensaje: `El cono de luz ${CAT.conoDesconocido} todavía no está en el catálogo, así que no se puede validar.`,
        },
        {
          campo: 'reliquias.HEAD.principal',
          mensaje:
            'El stat principal 99 no es uno de los posibles para la pieza 61011.',
        },
        {
          campo: 'reliquias.HEAD.substats.3',
          mensaje:
            'Las mejoras del substat 3 van de 0 a 2 (2 por cada aparición).',
        },
        {
          campo: 'reliquias.HAND.id',
          mensaje: `La pieza ${CAT.pieza} es de la ranura HEAD, no de HAND.`,
        },
      ],
    });
    expect(e.instantanea()).toEqual(antes);
  });

  it('un personaje que no está en el catálogo responde 404 personaje_desconocido sin cambios', async () => {
    const antes = e.instantanea();

    const respuesta = await guardar(ana, CAT.desconocido, { nivel: 1 });

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      message: 'Ese personaje todavía no está en el catálogo.',
      codigo: 'personaje_desconocido',
    });
    expect(e.instantanea()).toEqual(antes);
  });

  it.each([
    ['falta el nivel', {}],
    ['el nivel no es un número', { nivel: '80' }],
    ['un campo de más', { nivel: 80, valor: 1 }],
    [
      'una reliquia sin ranura válida',
      { nivel: 1, reliquias: [{ ranura: 'X', id: 1, nivel: 0, principal: 1 }] },
    ],
    [
      'más de 6 reliquias',
      {
        nivel: 1,
        reliquias: Array.from({ length: 7 }, () => ({
          ranura: 'HEAD',
          id: 1,
          nivel: 0,
          principal: 1,
        })),
      },
    ],
    [
      'un campo de más dentro de una traza',
      { nivel: 1, trazas: [{ pointId: 1, nivel: 1, extra: 1 }] },
    ],
    [
      'un id fuera de int4',
      { nivel: 1, conoDeLuz: { id: 2147483648, nivel: 1 } },
    ],
  ])(
    '%s: lo corta el ValidationPipe con 400 y no cambia nada',
    async (_caso, cuerpo) => {
      const antes = e.instantanea();

      const respuesta = await guardar(ana, CAT.personaje, cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.statusCode).toBe(400);
      expect(Array.isArray(respuesta.body.message)).toBe(true);
      expect(respuesta.body.codigo).toBeUndefined();
      expect(e.instantanea()).toEqual(antes);
    },
  );

  it.each([
    ['conoDeLuz es una lista vacía', { nivel: 1, conoDeLuz: [] }],
    [
      'conoDeLuz es una lista con un cono',
      { nivel: 1, conoDeLuz: [{ id: CAT.cono, nivel: 1 }] },
    ],
    ['una lista donde va una traza', { nivel: 1, trazas: [[]] }],
    ['una lista donde va una reliquia', { nivel: 1, reliquias: [[]] }],
    ['una traza nula', { nivel: 1, trazas: [null] }],
    ['una reliquia nula', { nivel: 1, reliquias: [null] }],
    [
      'un substat nulo',
      {
        nivel: 1,
        reliquias: [
          {
            ranura: 'HEAD',
            id: CAT.pieza,
            nivel: 0,
            principal: 1,
            substats: [null],
          },
        ],
      },
    ],
    ['un texto donde va un número', { nivel: 1, eidolon: '2' }],
    [
      'un campo desconocido dentro del cono',
      { nivel: 1, conoDeLuz: { id: CAT.cono, nivel: 1, extra: true } },
    ],
    ['el cuerpo es null', null],
  ])(
    'cuerpo mal formado (%s): 400 y no se escribe nada',
    async (_caso, cuerpo) => {
      const antes = e.instantanea();

      const respuesta = await e
        .put(`/player-characters/${CAT.personaje}`, ana)
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(cuerpo));

      expect(respuesta.status).toBe(400);
      // Lo corta el ValidationPipe: no llega a las reglas del juego con ids `undefined`.
      expect(respuesta.body).not.toHaveProperty('codigo');
      expect(JSON.stringify(respuesta.body)).not.toContain('undefined');
      expect(e.instantanea()).toEqual(antes);
    },
  );

  it('con solo una x-api-key responde 401 y no escribe nada', async () => {
    vi.stubEnv('ADMIN_API_KEY', 'k'.repeat(32));
    const antes = e.instantanea();

    const respuesta = await request(e.servidor)
      .put(`/player-characters/${CAT.personaje}`)
      .set('x-api-key', 'k'.repeat(32))
      .send({ nivel: 1 });

    expect(respuesta.status).toBe(401);
    expect(e.instantanea()).toEqual(antes);
  });

  it('un campo de más dice cuál es', async () => {
    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 80,
      valor: 1,
    });

    expect(respuesta.body.message).toEqual([
      'el parámetro valor no está permitido',
    ]);
  });

  it.each(['abc', '0', '-1', '1.5', '2147483648'])(
    'el id %s responde 400',
    async (id) => {
      const antes = e.instantanea();

      const respuesta = await e
        .put(`/player-characters/${id}`, ana)
        .send({ nivel: 1 });

      expect(respuesta.status).toBe(400);
      expect(e.instantanea()).toEqual(antes);
    },
  );

  it('sin sesión responde 401 y no cambia nada', async () => {
    const antes = e.instantanea();

    const respuesta = await request(e.servidor)
      .put(`/player-characters/${CAT.personaje}`)
      .send({ nivel: 1 });

    expect(respuesta.status).toBe(401);
    expect(e.instantanea()).toEqual(antes);
  });

  it('si la base falla responde 503 y no cambia nada', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    const antes = e.repo.estado();
    e.repo.caido = true;

    const respuesta = await guardar(ana, CAT.personaje, { nivel: 1 });

    e.repo.caido = false;
    expect(respuesta.status).toBe(503);
    expect(e.repo.estado()).toEqual(antes);
  });

  it('si el catálogo falla responde 503 y no cambia nada', async () => {
    const antes = e.repo.estado();
    e.catalogo.caido = true;

    const respuesta = await guardar(ana, CAT.personaje, { nivel: 1 });

    expect(respuesta.status).toBe(503);
    expect(e.repo.estado()).toEqual(antes);
  });
});

describe('PUT /player-characters/:characterId: versionEsperada (JD-B-001)', () => {
  const GUARDADO_EN = new Date('2026-02-01T00:00:00.123Z');
  const CAMBIADO = {
    message:
      'Este personaje cambió desde que lo abriste. No se guardó nada: recargá para ver la versión nueva.',
    codigo: 'personaje_cambiado',
  };
  const sembrarGuardado = () =>
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.personaje,
      updated_at: GUARDADO_EN,
    });

  it('con la versión que tiene guardada, guarda', async () => {
    sembrarGuardado();

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 40,
      versionEsperada: GUARDADO_EN.toISOString(),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.personaje).toMatchObject({
      origen: 'manual',
      nivel: 40,
      actualizadoEn: AHORA.toISOString(),
    });
    expect(e.repo.personajesGuardados[0]).toMatchObject({
      source: 'manual',
      level: 40,
    });
  });

  it('null agrega uno que todavía no estaba guardado', async () => {
    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 20,
      versionEsperada: null,
    });

    expect(respuesta.status).toBe(200);
    expect(e.repo.personajesGuardados).toHaveLength(1);
  });

  it('la versión que devuelve un guardado sirve para el siguiente', async () => {
    const primera = await guardar(ana, CAT.personaje, {
      nivel: 20,
      versionEsperada: null,
    });
    avanzar(1000);

    const segunda = await guardar(ana, CAT.personaje, {
      nivel: 30,
      versionEsperada: primera.body.personaje.actualizadoEn,
    });

    expect(segunda.status).toBe(200);
    expect(segunda.body.personaje.nivel).toBe(30);
  });

  it.each([
    ['null pero ya estaba guardado', () => null],
    ['otra fecha', () => '2026-02-01T00:00:00.124Z'],
  ])('%s: 409 personaje_cambiado y no cambia nada', async (_caso, version) => {
    sembrarGuardado();
    const antes = e.instantanea();

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 40,
      versionEsperada: version(),
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual(CAMBIADO);
    expect(e.instantanea()).toEqual(antes);
  });

  describe('reintento de un guardado que sí se hizo (T14, JD-A3-005)', () => {
    const cuerpo = { nivel: 40, eidolon: 2 };

    it('mismo cuerpo y misma versionEsperada dos veces: 200 las dos, misma respuesta y updated_at sin cambios', async () => {
      sembrarGuardado();
      const version = GUARDADO_EN.toISOString();
      const primera = await guardar(ana, CAT.personaje, {
        ...cuerpo,
        versionEsperada: version,
      });
      const guardado = e.instantanea();
      const escrito = e.repo.personajesGuardados[0].updated_at;
      avanzar(5000);

      const segunda = await guardar(ana, CAT.personaje, {
        ...cuerpo,
        versionEsperada: version,
      });

      expect(primera.status).toBe(200);
      expect(segunda.status).toBe(200);
      expect(segunda.body).toEqual(primera.body);
      expect(e.repo.personajesGuardados[0].updated_at).toEqual(escrito);
      expect(e.instantanea()).toEqual(guardado);
    });

    it('con versionEsperada null (personaje nuevo) también: 200 las dos y updated_at sin cambios', async () => {
      const primera = await guardar(ana, CAT.personaje, {
        ...cuerpo,
        versionEsperada: null,
      });
      const guardado = e.instantanea();
      avanzar(5000);

      const segunda = await guardar(ana, CAT.personaje, {
        ...cuerpo,
        versionEsperada: null,
      });

      expect(segunda.status).toBe(200);
      expect(segunda.body).toEqual(primera.body);
      expect(e.instantanea()).toEqual(guardado);
    });

    it('un cuerpo distinto con la versión vieja sigue dando 409 y no cambia nada', async () => {
      await guardar(ana, CAT.personaje, { ...cuerpo, versionEsperada: null });
      const antes = e.instantanea();

      const respuesta = await guardar(ana, CAT.personaje, {
        nivel: 41,
        eidolon: 2,
        versionEsperada: null,
      });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body).toEqual(CAMBIADO);
      expect(e.instantanea()).toEqual(antes);
    });

    it('lo guardado es de Enka aunque sea igual a lo pedido: 409 (no fue este guardado)', async () => {
      await guardar(ana, CAT.personaje, { ...cuerpo, versionEsperada: null });
      e.repo.personajesGuardados[0].source = 'enka';
      const antes = e.instantanea();

      const respuesta = await guardar(ana, CAT.personaje, {
        ...cuerpo,
        versionEsperada: null,
      });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body).toEqual(CAMBIADO);
      expect(e.instantanea()).toEqual(antes);
    });

    it('otra variante del Trazacaminos con el resto igual: 409', async () => {
      await guardar(ana, CAT.trazacaminos, {
        ...cuerpo,
        varianteId: CAT.trazacaminos,
        versionEsperada: null,
      });
      const antes = e.instantanea();

      const respuesta = await guardar(ana, CAT.trazacaminos, {
        ...cuerpo,
        varianteId: CAT.trazacaminos + 1,
        versionEsperada: null,
      });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body).toEqual(CAMBIADO);
      expect(e.instantanea()).toEqual(antes);
    });
  });

  it('una fecha pero lo quitaron mientras tanto: 409 y no lo vuelve a crear', async () => {
    const antes = e.instantanea();

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 40,
      versionEsperada: GUARDADO_EN.toISOString(),
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual(CAMBIADO);
    expect(e.instantanea()).toEqual(antes);
  });

  it('una sincronización después de abrir el editor no se pisa', async () => {
    await e.vincularYVerificar(ana, UID);
    const abierto = (await e.get('/player-characters', ana)).body.personajes[0];
    avanzar(2 * 60 * 1000);
    expect((await e.post('/game-account/sync', ana)).status).toBe(200);
    const antes = e.instantanea();

    const respuesta = await guardar(ana, abierto.characterId, {
      nivel: 20,
      versionEsperada: abierto.actualizadoEn,
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual(CAMBIADO);
    expect(e.instantanea()).toEqual(antes);
  });

  it('sin el campo guarda como antes aunque esté guardado', async () => {
    sembrarGuardado();

    const respuesta = await guardar(ana, CAT.personaje, { nivel: 40 });

    expect(respuesta.status).toBe(200);
    expect(e.repo.personajesGuardados[0].level).toBe(40);
  });

  it.each([
    ['un texto que no es fecha', 'ayer'],
    ['una fecha sin hora', '2026-02-01'],
    ['un número', 1769904000123],
    ['un texto vacío', ''],
  ])('%s: 400 del ValidationPipe y no cambia nada', async (_caso, version) => {
    sembrarGuardado();
    const antes = e.instantanea();

    const respuesta = await guardar(ana, CAT.personaje, {
      nivel: 40,
      versionEsperada: version,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toEqual([
      'versionEsperada debe ser una fecha ISO 8601 con hora, o null',
    ]);
    expect(respuesta.body).not.toHaveProperty('codigo');
    expect(e.instantanea()).toEqual(antes);
  });
});

describe('Enka pisa lo cargado a mano (R33)', () => {
  it('editar a mano uno que vino de Enka: la próxima sincronización lo reemplaza y lo nombra en reemplazados', async () => {
    await e.vincularYVerificar(ana, '700000001');
    expect(e.repo.personajesGuardados[0].source).toBe('enka');
    expect((await guardar(ana, CAT.personaje, { nivel: 20 })).status).toBe(200);
    expect(e.repo.personajesGuardados[0]).toMatchObject({
      source: 'manual',
      level: 20,
    });
    avanzar(2 * 60 * 1000);

    const sync = await e.post('/game-account/sync', ana);

    expect(sync.status).toBe(200);
    expect(sync.body.guardados).toBe(1);
    expect(sync.body.reemplazados).toEqual([
      {
        characterId: CAT.personaje,
        nombre: 'Marzo 7th',
        via: 'Preservación',
      },
    ]);
    expect(sync.body).not.toHaveProperty('conflictos');
    expect(e.repo.personajesGuardados[0]).toMatchObject({
      source: 'enka',
      level: 80,
    });
  });
});
