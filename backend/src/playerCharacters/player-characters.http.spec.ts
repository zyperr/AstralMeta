import {
  CAT,
  Entorno,
  personajeEnka,
  reliquiaEnka,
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

const lista = async (u: Usuario) =>
  (await e.get('/player-characters', u)).body.personajes;

describe('GET /player-characters (R21, R22)', () => {
  it('sin personajes devuelve una lista vacía, sin caché', async () => {
    const respuesta = await e.get('/player-characters', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({ personajes: [] });
  });

  it('devuelve el personaje con cono, reliquias y stats calculados con el catálogo', async () => {
    const guardado = e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.personaje,
      relics: [
        { id: 'r1', source: 'enka', ...reliquiaEnka('HEAD') },
        {
          id: 'r2',
          source: 'enka',
          ...reliquiaEnka('HEAD', { slot: 'HAND', level: 0, sub_affixes: [] }),
        },
      ],
    });

    const [personaje] = await lista(ana);

    expect(personaje).toEqual({
      characterId: CAT.personaje,
      varianteId: CAT.personaje,
      origen: 'enka',
      creadoEn: guardado.created_at.toISOString(),
      actualizadoEn: guardado.updated_at.toISOString(),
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
          // base 100 + paso 10 × nivel 15
          principal: {
            afijoId: 1,
            sinDatos: false,
            propiedad: 'HPDelta',
            nombre: 'PV',
            valor: 250,
            esPorcentaje: false,
          },
          substats: [
            // base 0.03 × 2 + paso 0.005 × 3
            expect.objectContaining({
              afijoId: 3,
              propiedad: 'AttackAddedRatio',
              esPorcentaje: true,
              cantidad: 2,
              mejoras: 3,
              sinDatos: false,
            }),
            // base 2 × 1 + paso 0.3 × 2
            expect.objectContaining({
              afijoId: 7,
              propiedad: 'SpeedDelta',
              esPorcentaje: false,
              cantidad: 1,
              mejoras: 2,
            }),
          ],
        },
        expect.objectContaining({ ranura: 'HAND', nivel: 0, substats: [] }),
      ],
    });
    expect(personaje.reliquias[0].substats[0].valor).toBeCloseTo(0.075, 10);
    expect(personaje.reliquias[0].substats[1].valor).toBeCloseTo(2.6, 10);
    expect(personaje.reliquias[1].principal.valor).toBe(100);
  });

  it('ordena las reliquias por ranura', async () => {
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.personaje,
      relics: [
        reliquiaEnka('OBJECT'),
        reliquiaEnka('HEAD'),
        reliquiaEnka('BODY'),
      ].map((r, i) => ({ id: `r${i}`, source: 'enka' as const, ...r })),
    });

    const [personaje] = await lista(ana);

    expect(
      personaje.reliquias.map((r: { ranura: string }) => r.ranura),
    ).toEqual(['HEAD', 'BODY', 'OBJECT']);
  });

  it('lo que el catálogo no tiene sale con su id y sinDatos, sin inventar valores (R18)', async () => {
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.desconocido,
      light_cone_id: CAT.conoDesconocido,
      relics: [
        {
          id: 'a',
          source: 'enka',
          ...reliquiaEnka('HEAD', { relic_id: CAT.piezaDesconocida }),
        },
        // Pieza conocida con un afijo que el catálogo no trae.
        {
          id: 'b',
          source: 'enka',
          ...reliquiaEnka('HAND', {
            main_affix_id: 77,
            sub_affixes: [{ affix_id: 99, count: 1, steps: 1 }],
          }),
        },
      ],
    });

    const [personaje] = await lista(ana);

    expect(personaje).toMatchObject({
      characterId: CAT.desconocido,
      sinDatos: true,
      nombre: null,
      rareza: null,
      via: null,
      elemento: null,
      imagen: null,
      nivel: 80,
      conoDeLuz: {
        id: CAT.conoDesconocido,
        sinDatos: true,
        nombre: null,
        imagen: null,
        nivel: 80,
        superposicion: 1,
      },
    });
    const sinPieza = {
      afijoId: 1,
      sinDatos: true,
      propiedad: null,
      nombre: null,
      valor: null,
      esPorcentaje: null,
    };
    expect(personaje.reliquias[0]).toMatchObject({
      id: CAT.piezaDesconocida,
      sinDatos: true,
      nombre: null,
      set: null,
      nivel: 15,
      principal: sinPieza,
    });
    expect(personaje.reliquias[0].substats[0]).toMatchObject({
      afijoId: 3,
      sinDatos: true,
      valor: null,
    });
    expect(personaje.reliquias[1]).toMatchObject({
      sinDatos: false,
      nombre: 'Casco de prueba',
    });
    expect(personaje.reliquias[1].principal).toMatchObject({
      afijoId: 77,
      sinDatos: true,
      valor: null,
    });
    expect(personaje.reliquias[1].substats[0]).toMatchObject({
      afijoId: 99,
      sinDatos: true,
      valor: null,
      cantidad: 1,
      mejoras: 1,
    });
  });

  it('un personaje sin cono lo devuelve en null', async () => {
    e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      light_cone_id: null,
      light_cone_level: null,
      light_cone_promotion: null,
      light_cone_superimposition: null,
      relics: [],
    });

    const [personaje] = await lista(ana);

    expect(personaje).toMatchObject({
      origen: 'manual',
      conoDeLuz: null,
      reliquias: [],
    });
  });

  it('los manuales se ven sin haber vinculado un UID', async () => {
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.personaje });

    expect(await lista(ana)).toHaveLength(1);
    expect((await e.get('/game-account', ana)).body.cuenta).toBeNull();
  });

  it('cada usuario ve solo los suyos', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    e.repo.sembrar(beto.id, 'manual', { character_id: CAT.trazacaminos });

    expect(
      (await lista(ana)).map((p: { characterId: number }) => p.characterId),
    ).toEqual([CAT.personaje]);
    expect(
      (await lista(beto)).map((p: { characterId: number }) => p.characterId),
    ).toEqual([CAT.trazacaminos]);
  });

  it('si la base falla responde 503', async () => {
    e.repo.caido = true;

    expect((await e.get('/player-characters', ana)).status).toBe(503);
  });

  it('si el catálogo falla responde 503', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    e.catalogo.caido = true;

    expect((await e.get('/player-characters', ana)).status).toBe(503);
  });
});

describe('Trazacaminos (R19)', () => {
  const imagenes = (p: { imagen: unknown }) => p.imagen;

  it('el id impar muestra al masculino y el par al femenino, con los mismos datos de su vía', async () => {
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.trazacaminos,
      variant_id: CAT.trazacaminos,
    });
    e.repo.sembrar(beto.id, 'enka', {
      character_id: CAT.trazacaminos,
      variant_id: CAT.trazacaminos + 1,
    });

    const [masculino] = await lista(ana);
    const [femenino] = await lista(beto);

    expect(imagenes(masculino)).toEqual({
      icono: 'hombre-icon',
      vista: 'hombre-preview',
      retrato: 'hombre-portrait',
    });
    expect(imagenes(femenino)).toEqual({
      icono: 'mujer-icon',
      vista: 'mujer-preview',
      retrato: 'mujer-portrait',
    });
    expect(femenino.varianteId).toBe(CAT.trazacaminos + 1);
    const {
      imagen: _a,
      varianteId: _b,
      creadoEn: _c,
      actualizadoEn: _d,
      ...restoM
    } = masculino;
    const {
      imagen: _e,
      varianteId: _f,
      creadoEn: _g,
      actualizadoEn: _h,
      ...restoF
    } = femenino;
    expect(restoF).toEqual(restoM);
    expect(restoM).toMatchObject({
      characterId: CAT.trazacaminos,
      nombre: 'Trazacaminos',
      via: 'Destrucción',
    });
  });

  it('un personaje con id par que no tiene imágenes alternativas usa las suyas', async () => {
    e.repo.sembrar(ana.id, 'enka', {
      character_id: CAT.personaje,
      variant_id: CAT.personaje + 1,
    });

    const [personaje] = await lista(ana);

    expect(personaje.imagen).toEqual({
      icono: 'marzo-icon',
      vista: 'marzo-preview',
      retrato: 'marzo-portrait',
    });
  });

  it('al sincronizar, las dos variantes terminan en el mismo personaje y conservan la imagen que juega', async () => {
    await e.vincularYVerificar(ana, '700000001', {
      personajes: [
        personajeEnka(CAT.trazacaminos, { variant_id: CAT.trazacaminos + 1 }),
      ],
    });

    const [personaje] = await lista(ana);

    expect(personaje).toMatchObject({
      characterId: CAT.trazacaminos,
      varianteId: CAT.trazacaminos + 1,
    });
    expect(personaje.imagen.retrato).toBe('mujer-portrait');
  });
});

describe('DELETE /player-characters/:characterId (R23)', () => {
  it('quita el personaje con sus reliquias, devuelve 204 y no toca los demás', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.trazacaminos });

    const respuesta = await e.delete(
      `/player-characters/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(204);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.text).toBe('');
    expect(e.repo.personajesGuardados.map((p) => p.character_id)).toEqual([
      CAT.trazacaminos,
    ]);
  });

  it('uno que no tiene responde 404 y no cambia nada', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    const antes = e.repo.estado();

    const respuesta = await e.delete(
      `/player-characters/${CAT.trazacaminos}`,
      ana,
    );

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      statusCode: 404,
      message: 'No tenés ese personaje guardado.',
      error: 'Not Found',
    });
    expect(e.repo.estado()).toEqual(antes);
  });

  it('no puede quitar el personaje de otro usuario', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    const antes = e.repo.estado();

    const respuesta = await e.delete(
      `/player-characters/${CAT.personaje}`,
      beto,
    );

    expect(respuesta.status).toBe(404);
    expect(e.repo.estado()).toEqual(antes);
  });

  it.each(['abc', '0', '-1', '1.5', '2147483648'])(
    'el id %s responde 400 y no cambia nada',
    async (id) => {
      e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
      const antes = e.repo.estado();

      const respuesta = await e.delete(`/player-characters/${id}`, ana);

      expect(respuesta.status).toBe(400);
      expect(e.repo.estado()).toEqual(antes);
    },
  );

  it('si sigue visible en el juego, vuelve en la próxima sincronización (R23)', async () => {
    await e.vincularYVerificar(ana, '700000001');
    expect(
      (await e.delete(`/player-characters/${CAT.personaje}`, ana)).status,
    ).toBe(204);
    expect(await lista(ana)).toEqual([]);
    vi.setSystemTime(Date.now() + 2 * 60 * 1000);

    const sync = await e.post('/game-account/sync', ana);

    expect(sync.body.guardados).toBe(1);
    expect(await lista(ana)).toHaveLength(1);
  });

  it('si la base falla no cambia nada y responde 503', async () => {
    e.repo.sembrar(ana.id, 'enka', { character_id: CAT.personaje });
    const antes = e.repo.estado();
    e.repo.caido = true;

    expect(
      (await e.delete(`/player-characters/${CAT.personaje}`, ana)).status,
    ).toBe(503);
    e.repo.caido = false;
    expect(e.repo.estado()).toEqual(antes);
  });
});
