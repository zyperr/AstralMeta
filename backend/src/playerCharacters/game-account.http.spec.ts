import request from 'supertest';
import { EnkaError } from '../enka/enka.errors.js';
import {
  AHORA,
  avanzar,
  CAT,
  Entorno,
  esperar,
  personajeEnka,
  reliquiaEnka,
  showcaseEnka,
  UID,
  UID_B,
  type Usuario,
} from './player-characters.fake-spec.js';

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const iso = (ms: number) => new Date(ms).toISOString();

/** Deja vencido el código pendiente (la sesión no dura tanto como para adelantar el reloj 24 h). */
function vencerCodigo(userId: string) {
  const clave = `enka:vinculo:${userId}`;
  const actual = e.redis.valores.get(clave)!;
  e.redis.valores.set(clave, {
    ...actual,
    valor: JSON.stringify({
      ...JSON.parse(actual.valor),
      venceEn: Date.now() - 1,
    }),
  });
}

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

/** Firma con el código escrito de varias maneras que el juego o el jugador pueden producir. */
const FIRMAS: [string, (c: string) => string][] = [
  ['exacto', (c) => c],
  ['en minúsculas', (c) => c.toLowerCase()],
  [
    'con etiquetas de color',
    (c) => `<color=#ffcc00>${c.slice(0, 4)}</color>${c.slice(4)}`,
  ],
  ['con espacios', (c) => `${c.slice(0, 3)} ${c.slice(3, 6)}  ${c.slice(6)}`],
  [
    'mezclado con texto, etiquetas y minúsculas',
    (c) => `Hola <b>${c.slice(0, 3).toLowerCase()}</b> ${c.slice(3)} gracias`,
  ],
];

describe('sesión obligatoria', () => {
  const rutas: [string, string][] = [
    ['get', '/game-account'],
    ['post', '/game-account/link'],
    ['post', '/game-account/verify'],
    ['post', '/game-account/sync'],
    ['post', `/game-account/conflicts/${CAT.personaje}`],
    ['delete', '/game-account'],
    ['get', '/player-characters'],
    ['delete', `/player-characters/${CAT.personaje}`],
  ];

  it.each(rutas)(
    '%s %s sin sesión responde 401 y no cambia nada',
    async (metodo, ruta) => {
      const antes = e.instantanea();

      const respuesta = await (request(e.servidor) as any)
        [metodo](ruta)
        .send({ uid: UID });

      expect(respuesta.status).toBe(401);
      expect(respuesta.headers['cache-control']).toBe('no-store');
      expect(e.instantanea()).toEqual(antes);
      expect(e.enka.llamadas).toEqual([]);
    },
  );
});

describe('POST /game-account/link (R1-R4)', () => {
  it('devuelve el código, lo guarda 24 horas y no consulta a Enka', async () => {
    const respuesta = await e
      .post('/game-account/link', ana)
      .send({ uid: UID });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      uid: UID,
      codigo: expect.stringMatching(/^AM-[2-9A-HJKMNP-Z]{6}$/),
      venceEn: iso(AHORA.getTime() + 24 * HORA),
    });
    expect(e.redis.valores.get(`enka:vinculo:${ana.id}`)?.segundos).toBe(
      24 * 60 * 60,
    );
    expect(e.enka.llamadas).toEqual([]);
    expect(e.repo.cuentas).toEqual([]);
  });

  it.each([
    ['con letras', 'abc123456'],
    ['de 8 dígitos', '70000000'],
    ['de 10 dígitos', '7000000012'],
    ['que empieza con 0', '012345678'],
    ['con espacios', '7000 0001'],
    ['vacío', ''],
  ])(
    'un UID %s responde 400, sin consultar y sin cambios',
    async (_nombre, uid) => {
      const antes = e.instantanea();

      const respuesta = await e.post('/game-account/link', ana).send({ uid });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toEqual({
        statusCode: 400,
        message: ['El UID debe tener 9 dígitos y no puede empezar con 0.'],
        error: 'Bad Request',
      });
      expect(e.instantanea()).toEqual(antes);
      expect(e.enka.llamadas).toEqual([]);
    },
  );

  it('un UID numérico o ausente también se rechaza', async () => {
    const numerico = await e
      .post('/game-account/link', ana)
      .send({ uid: 700000001 });
    const ausente = await e.post('/game-account/link', ana).send({});

    expect(numerico.status).toBe(400);
    expect(ausente.status).toBe(400);
    expect(e.redis.valores.size).toBe(0);
  });

  it('pedir otro código lo reemplaza: el anterior ya no verifica (R4)', async () => {
    const primero = (await e.post('/game-account/link', ana).send({ uid: UID }))
      .body;
    const segundo = (await e.post('/game-account/link', ana).send({ uid: UID }))
      .body;
    expect(segundo.codigo).not.toBe(primero.codigo);
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: primero.codigo }));

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('codigo_no_visible');
    expect((await e.get('/game-account', ana)).body.pendiente.codigo).toBe(
      segundo.codigo,
    );
  });

  it('con un UID ya vinculado responde 409 sin gastar el cupo ni cambiar nada', async () => {
    await e.vincularYVerificar(ana, UID);
    const antes = e.instantanea();

    const respuesta = await e
      .post('/game-account/link', ana)
      .send({ uid: UID_B });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'Ya tenés un UID vinculado. Desvinculalo antes de vincular otro.',
      codigo: 'cuenta_ya_vinculada',
    });
    expect(e.instantanea()).toEqual(antes);
  });

  it('nunca dice si el UID es de otra cuenta: la respuesta tiene la misma forma', async () => {
    await e.vincularYVerificar(ana, UID);

    const respuesta = await e
      .post('/game-account/link', beto)
      .send({ uid: UID });

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body).sort()).toEqual([
      'codigo',
      'uid',
      'venceEn',
    ]);
  });

  it('permite 10 códigos por hora por usuario y el 11 responde 429 con Retry-After', async () => {
    for (let i = 0; i < 10; i += 1) {
      expect(
        (await e.post('/game-account/link', ana).send({ uid: UID })).status,
      ).toBe(200);
    }
    const antes = e.instantanea();

    const respuesta = await e
      .post('/game-account/link', ana)
      .send({ uid: UID_B });

    expect(respuesta.status).toBe(429);
    expect(respuesta.headers['retry-after']).toBe('3600');
    expect(respuesta.body.message).toBe(
      'Pediste demasiados códigos. Probá de nuevo más tarde.',
    );
    expect(e.instantanea()).toEqual(antes);
    // Otro usuario no se ve afectado.
    expect(
      (await e.post('/game-account/link', beto).send({ uid: UID })).status,
    ).toBe(200);
  });

  it('si Redis no responde, 503 y el cupo no se gasta', async () => {
    e.redis.caido = true;

    const respuesta = await e
      .post('/game-account/link', ana)
      .send({ uid: UID });

    expect(respuesta.status).toBe(503);
    e.redis.caido = false;
    expect(e.redis.contadores.size).toBe(0);
  });
});

describe('GET /game-account', () => {
  it('sin nada devuelve cuenta y pendiente en null', async () => {
    const respuesta = await e.get('/game-account', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({ cuenta: null, pendiente: null });
  });

  it('muestra el pendiente propio y nunca el de otro usuario', async () => {
    const codigo = (await e.post('/game-account/link', ana).send({ uid: UID }))
      .body.codigo;

    expect((await e.get('/game-account', ana)).body).toEqual({
      cuenta: null,
      pendiente: {
        uid: UID,
        codigo,
        venceEn: iso(AHORA.getTime() + 24 * HORA),
      },
    });
    expect((await e.get('/game-account', beto)).body).toEqual({
      cuenta: null,
      pendiente: null,
    });
  });

  it('un código vencido ya no aparece', async () => {
    await e.post('/game-account/link', ana).send({ uid: UID });
    vencerCodigo(ana.id);

    expect((await e.get('/game-account', ana)).body.pendiente).toBeNull();
  });
});

describe('POST /game-account/verify (R5-R9)', () => {
  it('sin código pendiente responde 409 sin_codigo y no consulta a Enka', async () => {
    const antes = e.instantanea();

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'No tenés un código pendiente o venció. Ingresá tu UID para pedir uno nuevo.',
      codigo: 'sin_codigo',
    });
    expect(e.enka.llamadas).toEqual([]);
    expect(e.instantanea()).toEqual(antes);
  });

  it('con el código vencido (24 h) responde 409 sin_codigo', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    vencerCodigo(ana.id);
    const antes = e.instantanea();

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('sin_codigo');
    expect(e.enka.llamadas).toEqual([]);
    expect(e.instantanea()).toEqual(antes);
  });

  it.each(FIRMAS)('acepta el código %s', async (_nombre, escribir) => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: escribir(codigo) }));

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.cuenta.uid).toBe(UID);
  });

  it('vincula, guarda los personajes de esa misma respuesta y borra el pendiente', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        firma: codigo,
        personajes: [personajeEnka(), personajeEnka(CAT.trazacaminos)],
      }),
    );

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      cuenta: {
        uid: UID,
        apodo: 'Jugador de prueba',
        nivel: 70,
        verificadaEn: AHORA.toISOString(),
        sincronizadaEn: AHORA.toISOString(),
        proximaEn: iso(AHORA.getTime() + MIN),
      },
      mostrados: true,
      guardados: 2,
      conflictos: [],
    });
    expect(e.enka.llamadas).toEqual([UID]);
    expect(
      e.repo.personajesGuardados.map((p) => [
        p.user_id,
        p.character_id,
        p.source,
      ]),
    ).toEqual([
      [ana.id, CAT.personaje, 'enka'],
      [ana.id, CAT.trazacaminos, 'enka'],
    ]);
    expect(e.repo.personajesGuardados[0].relics).toHaveLength(1);
    expect((await e.get('/game-account', ana)).body.pendiente).toBeNull();
    expect(e.email.intentados).toEqual([]);
  });

  it('un código casi igual se rechaza con 409, Retry-After, sin cambios y el código sigue vigente (R6)', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    const ultimo = codigo.at(-1) === '2' ? '3' : '2';
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, { firma: codigo.slice(0, -1) + ultimo }),
    );
    const antes = e.repo.estado();

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.headers['retry-after']).toBe('60');
    expect(respuesta.body).toEqual({
      message:
        'Todavía no vemos el código en tu firma del juego. El cambio puede tardar unos minutos: probá de nuevo más tarde.',
      codigo: 'codigo_no_visible',
    });
    expect(e.repo.estado()).toEqual(antes);
    expect((await e.get('/game-account', ana)).body.pendiente.codigo).toBe(
      codigo,
    );
  });

  it('una firma vacía o ausente también responde codigo_no_visible', async () => {
    await e.post('/game-account/link', ana).send({ uid: UID });
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: null }));

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('codigo_no_visible');
  });

  it('el código sirve solo a su usuario y su UID', async () => {
    const delA = (await e.post('/game-account/link', ana).send({ uid: UID }))
      .body.codigo;
    const delB = (await e.post('/game-account/link', beto).send({ uid: UID }))
      .body.codigo;
    expect(delA).not.toBe(delB);
    // La firma del UID lleva solo el código de Ana.
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: delA }));

    const deBeto = await e.post('/game-account/verify', beto);
    expect(deBeto.status).toBe(409);
    expect(deBeto.body.codigo).toBe('codigo_no_visible');
    expect(e.repo.cuentas).toEqual([]);

    const deAna = await e.post('/game-account/verify', ana);
    expect(deAna.status).toBe(200);
    expect(e.repo.cuentas.map((c) => c.user_id)).toEqual([ana.id]);
  });

  it('otro usuario sin código pendiente no puede usar el de Ana', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));

    const respuesta = await e.post('/game-account/verify', beto);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('sin_codigo');
    expect(e.repo.cuentas).toEqual([]);
  });

  it('verifica el UID pendiente y no uno del cuerpo', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    e.enka.respuestas.set(UID_B, showcaseEnka(UID_B, { firma: codigo }));

    const respuesta = await e
      .post('/game-account/verify', ana)
      .send({ uid: UID_B });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.cuenta.uid).toBe(UID);
    expect(e.enka.llamadas).toEqual([UID]);
    expect(e.repo.cuentas.map((c) => c.uid)).toEqual([UID]);
  });

  it('reusa la respuesta guardada: dos verificaciones seguidas hacen una sola consulta', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: null }));
    expect((await e.post('/game-account/verify', ana)).status).toBe(409);

    // La firma cambia en Enka, pero la copia guardada sigue vigente.
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    avanzar(20 * 1000);
    const repetida = await e.post('/game-account/verify', ana);

    expect(repetida.status).toBe(409);
    expect(repetida.headers['retry-after']).toBe('40');
    expect(e.enka.llamadas).toEqual([UID]);

    avanzar(41 * 1000);
    expect((await e.post('/game-account/verify', ana)).status).toBe(200);
    expect(e.enka.llamadas).toEqual([UID, UID]);
  });

  it('consultas en paralelo hacen una sola llamada a Enka; la otra recibe 429 con Retry-After (R13)', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    const abrir = e.enka.cerrarPuerta();
    setTimeout(abrir, 50);

    const respuestas = await Promise.all([
      e.post('/game-account/verify', ana),
      e.post('/game-account/verify', ana),
      e.post('/game-account/verify', ana),
    ]);

    expect(e.enka.llamadas).toEqual([UID]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 429, 429]);
    const rechazada = respuestas.find((r) => r.status === 429)!;
    expect(rechazada.headers['retry-after']).toBe('60');
    expect(e.repo.cuentas).toHaveLength(1);
  });

  it('si Enka pide frenar (429) ninguna cuenta consulta hasta que pase la espera (R15)', async () => {
    await e.post('/game-account/link', ana).send({ uid: UID });
    await e.post('/game-account/link', beto).send({ uid: UID_B });
    e.enka.respuestas.set(UID, new EnkaError('limite', 429, 120));

    const primera = await e.post('/game-account/verify', ana);

    expect(primera.status).toBe(503);
    expect(primera.headers['retry-after']).toBe('120');
    expect(primera.body).toEqual({
      message:
        'Enka no está disponible por ahora. No se cambió nada: probá de nuevo más tarde.',
      codigo: 'enka_no_disponible',
    });
    expect(e.enka.llamadas).toEqual([UID]);

    // Otra cuenta, otro UID: tampoco se consulta mientras dure la pausa.
    const { codigo } = (await e.get('/game-account', beto)).body.pendiente;
    e.enka.respuestas.set(UID_B, showcaseEnka(UID_B, { firma: codigo }));
    avanzar(30 * 1000);
    const segunda = await e.post('/game-account/verify', beto);
    expect(segunda.status).toBe(503);
    expect(segunda.headers['retry-after']).toBe('90');
    expect(e.enka.llamadas).toEqual([UID]);
    expect(e.repo.cuentas).toEqual([]);

    avanzar(91 * 1000);
    expect((await e.post('/game-account/verify', beto)).status).toBe(200);
    expect(e.enka.llamadas).toEqual([UID, UID_B]);
  });

  it.each([
    [
      'UID inexistente o sin personajes públicos',
      new EnkaError('no_encontrado', 404),
      404,
      'uid_no_encontrado',
    ],
    [
      'mantenimiento',
      new EnkaError('mantenimiento', 424),
      503,
      'enka_no_disponible',
    ],
    [
      'falla o tiempo agotado',
      new EnkaError('no_disponible', 500),
      503,
      'enka_no_disponible',
    ],
    [
      'respuesta con forma inesperada',
      new EnkaError('no_disponible', 200),
      503,
      'enka_no_disponible',
    ],
    ['error no previsto', new Error('boom'), 503, 'enka_no_disponible'],
  ])(
    'si Enka falla (%s) no cambia ningún dato',
    async (_nombre, error, estado, codigo) => {
      await e.post('/game-account/link', ana).send({ uid: UID });
      e.enka.respuestas.set(UID, error);
      const antes = e.repo.estado();
      const pendiente = (await e.get('/game-account', ana)).body.pendiente;

      const respuesta = await e.post('/game-account/verify', ana);

      expect(respuesta.status).toBe(estado);
      expect(respuesta.body.codigo).toBe(codigo);
      expect(respuesta.headers['retry-after']).toBeUndefined();
      expect(e.repo.estado()).toEqual(antes);
      expect((await e.get('/game-account', ana)).body.pendiente).toEqual(
        pendiente,
      );
      expect(e.email.intentados).toEqual([]);
    },
  );

  it('con un UID ya vinculado responde 409 cuenta_ya_vinculada', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    expect((await e.post('/game-account/verify', ana)).status).toBe(200);
    // Un pendiente sobrante de antes de vincular.
    e.redis.valores.set(`enka:vinculo:${ana.id}`, {
      valor: JSON.stringify({ uid: UID_B, codigo, venceEn: Date.now() + HORA }),
      segundos: 100,
    });
    const antes = e.repo.estado();

    const respuesta = await e.post('/game-account/verify', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('cuenta_ya_vinculada');
    expect(e.repo.estado()).toEqual(antes);
  });

  it('showcase vacío u oculto: vincula, no guarda personajes y lo indica (R16)', async () => {
    const cuerpo = await e.vincularYVerificar(ana, UID, {
      mostrados: false,
      personajes: [],
    });

    expect(cuerpo).toEqual({
      cuenta: {
        uid: UID,
        apodo: 'Jugador de prueba',
        nivel: 70,
        verificadaEn: AHORA.toISOString(),
        sincronizadaEn: null,
        proximaEn: iso(AHORA.getTime() + MIN),
      },
      mostrados: false,
      guardados: 0,
      conflictos: [],
    });
    expect(e.repo.personajesGuardados).toEqual([]);
  });

  it('si pidió otro código mientras se consultaba, la prueba ya no vale', async () => {
    const { codigo } = (
      await e.post('/game-account/link', ana).send({ uid: UID })
    ).body;
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    const abrir = e.enka.cerrarPuerta();

    const verificacion = e.post('/game-account/verify', ana).then((r) => r);
    await esperar(() => e.enka.llamadas.length === 1);
    expect(
      (await e.post('/game-account/link', ana).send({ uid: UID_B })).status,
    ).toBe(200);
    abrir();
    const respuesta = await verificacion;

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('sin_codigo');
    expect(e.repo.cuentas).toEqual([]);
    expect(e.repo.personajesGuardados).toEqual([]);
  });

  it('un personaje manual con otros datos sale como conflicto y no se toca', async () => {
    const manual = e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      level: 40,
    });

    const cuerpo = await e.vincularYVerificar(ana, UID);

    expect(cuerpo.guardados).toBe(0);
    expect(cuerpo.conflictos).toHaveLength(1);
    expect(cuerpo.conflictos[0].characterId).toBe(CAT.personaje);
    expect(e.repo.personajesGuardados).toEqual([manual]);
  });
});

describe('traspaso del UID (R8)', () => {
  async function vincularAna() {
    await e.vincularYVerificar(ana, UID, {
      personajes: [personajeEnka(), personajeEnka(CAT.trazacaminos)],
    });
    e.repo.sembrar(ana.id, 'manual', { character_id: 4242 });
    e.repo.personajesGuardados = e.repo.personajesGuardados.filter(
      (p) => !(p.character_id === CAT.trazacaminos),
    );
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.trazacaminos });
  }

  it('mueve el vínculo, borra solo los personajes de Enka del dueño anterior y le avisa por email', async () => {
    await vincularAna();
    e.repo.sembrar(ana.id, 'enka', { character_id: 1111 });
    const manualesDeAna = e.repo.personajesGuardados
      .filter((p) => p.source === 'manual')
      .map((p) => p.character_id)
      .sort();

    avanzar(2 * MIN);
    const cuerpo = await e.vincularYVerificar(beto, UID, {
      apodo: 'Nuevo dueño',
      personajes: [personajeEnka()],
    });

    expect(cuerpo.cuenta.apodo).toBe('Nuevo dueño');
    expect(e.repo.cuentas.map((c) => [c.user_id, c.uid])).toEqual([
      [beto.id, UID],
    ]);
    expect(
      e.repo.personajesGuardados
        .filter((p) => p.user_id === ana.id)
        .map((p) => [p.character_id, p.source])
        .sort(),
    ).toEqual(manualesDeAna.map((id) => [id, 'manual']).sort());
    expect(
      e.repo.personajesGuardados.filter((p) => p.user_id === beto.id),
    ).toHaveLength(1);

    await e.enSegundoPlano();
    expect(e.email.enviados).toHaveLength(1);
    const mensaje = e.email.enviados[0];
    expect(mensaje.to).toBe('ana@ejemplo.com');
    expect(mensaje.subject).toBe(
      'Tu UID se vinculó a otra cuenta de AstralMeta',
    );
    expect(mensaje.text).toContain('termina en 001');
    expect(mensaje.text).not.toContain(UID);
    expect(mensaje.text).not.toContain('Nuevo dueño');
    expect(mensaje.html).not.toContain(UID);
    // Ana ya no ve el vínculo.
    expect((await e.get('/game-account', ana)).body.cuenta).toBeNull();
  });

  it('si el email no sale, el traspaso igual se hace y la respuesta es 200', async () => {
    await vincularAna();
    e.email.falla = true;
    avanzar(2 * MIN);

    const cuerpo = await e.vincularYVerificar(beto, UID);

    expect(cuerpo.cuenta.uid).toBe(UID);
    await e.enSegundoPlano();
    expect(e.email.intentados).toHaveLength(1);
    expect(e.repo.cuentas.map((c) => c.user_id)).toEqual([beto.id]);
  });

  it('sin dueño anterior no se manda ningún email', async () => {
    await e.vincularYVerificar(ana, UID);
    await e.enSegundoPlano();
    expect(e.email.intentados).toEqual([]);
  });

  it('si la transacción falla, el dueño anterior conserva todo y no sale ningún email', async () => {
    await vincularAna();
    const codigo = (await e.post('/game-account/link', beto).send({ uid: UID }))
      .body.codigo;
    avanzar(2 * MIN);
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: codigo }));
    const antes = e.repo.estado();
    // Beto ya tenía una cuenta de juego sin que el servicio lo viera (otra petición en curso).
    const original = e.repo.cuenta.bind(e.repo);
    e.repo.cuenta = async (id) => (id === beto.id ? null : original(id));
    e.repo.cuentas.push({
      id: 'x',
      user_id: beto.id,
      uid: UID_B,
      nickname: 'x',
      level: 1,
      verified_at: new Date(),
      synced_at: null,
      next_sync_at: null,
    });
    const conExtra = e.repo.estado();

    const respuesta = await e.post('/game-account/verify', beto);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('cuenta_ya_vinculada');
    expect(e.repo.estado()).toEqual(conExtra);
    expect(antes.cuentas).toHaveLength(1);
    await e.enSegundoPlano();
    expect(e.email.intentados).toEqual([]);
  });

  it('dos cuentas que verifican el mismo UID a la vez dejan un solo dueño y un solo aviso', async () => {
    const delA = (await e.post('/game-account/link', ana).send({ uid: UID }))
      .body.codigo;
    const delB = (await e.post('/game-account/link', beto).send({ uid: UID }))
      .body.codigo;
    const cata = await e.usuario('cata@ejemplo.com');
    await e.post('/game-account/link', cata).send({ uid: UID });
    e.enka.respuestas.set(UID, showcaseEnka(UID, { firma: `${delA} ${delB}` }));
    // Calienta la copia guardada: las dos cuentas la usan sin consultar a Enka.
    expect((await e.post('/game-account/verify', cata)).status).toBe(409);

    const respuestas = await Promise.all([
      e.post('/game-account/verify', ana),
      e.post('/game-account/verify', beto),
    ]);

    expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
    expect(e.enka.llamadas).toEqual([UID]);
    expect(e.repo.cuentas.filter((c) => c.uid === UID)).toHaveLength(1);
    expect(e.repo.cuentas).toHaveLength(1);
    await e.enSegundoPlano();
    expect(e.email.enviados).toHaveLength(1);
    const duenoFinal = e.repo.cuentas[0].user_id;
    const perdedor = duenoFinal === ana.id ? beto : ana;
    expect(e.email.enviados[0].to).toBe(perdedor.correo);
    expect(
      e.repo.personajesGuardados.filter(
        (p) => p.user_id === perdedor.id && p.source === 'enka',
      ),
    ).toEqual([]);
  });
});

describe('POST /game-account/sync (R10-R19, R33)', () => {
  it('sin UID vinculado responde 409 y no consulta a Enka', async () => {
    const antes = e.instantanea();

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message: 'No tenés un UID vinculado.',
      codigo: 'cuenta_no_vinculada',
    });
    expect(e.enka.llamadas).toEqual([]);
    expect(e.instantanea()).toEqual(antes);
  });

  it('reemplaza entero el personaje de Enka con sus reliquias y conserva los que ya no se muestran (R11, R12)', async () => {
    await e.vincularYVerificar(ana, UID, {
      personajes: [
        personajeEnka(CAT.personaje, {
          level: 50,
          relics: [
            reliquiaEnka('HEAD'),
            reliquiaEnka('HAND'),
            reliquiaEnka('BODY'),
          ],
        }),
        personajeEnka(CAT.trazacaminos),
      ],
    });
    const viejo = structuredClone(
      e.repo.personajesGuardados.find(
        (p) => p.character_id === CAT.trazacaminos,
      )!,
    );
    avanzar(10 * MIN);
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        apodo: 'Otro apodo',
        nivel: 71,
        personajes: [
          personajeEnka(CAT.personaje, {
            level: 80,
            eidolon: 6,
            traces: [{ point_id: 1001002, level: 1 }],
            light_cone_id: null,
            light_cone_level: null,
            light_cone_promotion: null,
            light_cone_superimposition: null,
            relics: [reliquiaEnka('FOOT', { level: 3 })],
          }),
        ],
      }),
    );

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      mostrados: true,
      guardados: 1,
      conflictos: [],
      sincronizadoEn: iso(AHORA.getTime() + 10 * MIN),
      proximaEn: iso(AHORA.getTime() + 11 * MIN),
    });
    const nuevo = e.repo.personajesGuardados.find(
      (p) => p.character_id === CAT.personaje,
    )!;
    expect(nuevo).toMatchObject({
      level: 80,
      eidolon: 6,
      source: 'enka',
      traces: [{ point_id: 1001002, level: 1 }],
      light_cone_id: null,
      light_cone_superimposition: null,
    });
    expect(nuevo.relics.map((r) => [r.slot, r.level])).toEqual([['FOOT', 3]]);
    // El que ya no se muestra queda igual, con su fecha de última actualización.
    expect(
      e.repo.personajesGuardados.find(
        (p) => p.character_id === CAT.trazacaminos,
      ),
    ).toEqual(viejo);
    expect(e.repo.cuentas[0]).toMatchObject({
      nickname: 'Otro apodo',
      level: 71,
    });
    expect((await e.get('/game-account', ana)).body.cuenta.sincronizadaEn).toBe(
      iso(AHORA.getTime() + 10 * MIN),
    );
  });

  it('un personaje manual distinto no se toca: sale como conflicto con las dos versiones y los demás se guardan', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    const manual = e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      level: 40,
      relics: [],
    });
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        personajes: [
          personajeEnka(CAT.personaje),
          personajeEnka(CAT.trazacaminos),
        ],
      }),
    );
    avanzar(2 * MIN);

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.guardados).toBe(1);
    expect(respuesta.body.conflictos).toHaveLength(1);
    const [conflicto] = respuesta.body.conflictos;
    expect(conflicto.characterId).toBe(CAT.personaje);
    expect(conflicto.manual).toMatchObject({
      characterId: CAT.personaje,
      origen: 'manual',
      nivel: 40,
      nombre: 'Marzo 7th',
      reliquias: [],
    });
    expect(conflicto.enka).toMatchObject({
      characterId: CAT.personaje,
      origen: 'enka',
      nivel: 80,
      eidolon: 2,
      creadoEn: null,
      actualizadoEn: null,
    });
    expect(conflicto.enka.reliquias).toHaveLength(1);
    expect(
      e.repo.personajesGuardados.find((p) => p.character_id === CAT.personaje),
    ).toEqual(manual);
    expect(
      e.repo.personajesGuardados.find(
        (p) => p.character_id === CAT.trazacaminos,
      )!.source,
    ).toBe('enka');
  });

  it('un personaje manual idéntico al de Enka no es conflicto ni se toca', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    const igual = personajeEnka(CAT.personaje, {
      traces: [
        { point_id: 2, level: 1 },
        { point_id: 1, level: 3 },
      ],
      relics: [reliquiaEnka('HAND'), reliquiaEnka('HEAD')],
    });
    // Mismo contenido con otro orden de trazas, reliquias y substats.
    const manual = e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      traces: [
        { point_id: 1, level: 3 },
        { point_id: 2, level: 1 },
      ],
      relics: [
        reliquiaEnka('HEAD'),
        reliquiaEnka('HAND', {
          sub_affixes: [
            { affix_id: 7, count: 1, steps: 2 },
            { affix_id: 3, count: 2, steps: 3 },
          ],
        }),
      ].map((r) => ({ id: 'r', source: 'manual' as const, ...r })),
    });
    e.enka.respuestas.set(UID, showcaseEnka(UID, { personajes: [igual] }));
    avanzar(2 * MIN);

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.body).toMatchObject({ guardados: 0, conflictos: [] });
    expect(e.repo.personajesGuardados).toEqual([manual]);
  });

  it('showcase oculto o vacío responde 200 con mostrados false y no cambia nada (R16)', async () => {
    await e.vincularYVerificar(ana, UID);
    const antes = e.repo.estado();
    const cuenta = (await e.get('/game-account', ana)).body.cuenta;

    for (const showcase of [
      showcaseEnka(UID, { mostrados: false, personajes: [] }),
      showcaseEnka(UID, { mostrados: true, personajes: [] }),
      showcaseEnka(UID, { mostrados: false }),
    ]) {
      avanzar(2 * MIN);
      e.enka.respuestas.set(UID, showcase);
      const respuesta = await e.post('/game-account/sync', ana);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        mostrados: false,
        guardados: 0,
        conflictos: [],
        sincronizadoEn: cuenta.sincronizadaEn,
        proximaEn: cuenta.proximaEn,
      });
      expect(e.repo.estado()).toEqual(antes);
    }
  });

  it('dos sincronizaciones seguidas reusan la respuesta guardada: una sola consulta', async () => {
    await e.vincularYVerificar(ana, UID);
    avanzar(2 * MIN);
    e.enka.llamadas.length = 0;

    const primera = await e.post('/game-account/sync', ana);
    avanzar(10 * 1000);
    const segunda = await e.post('/game-account/sync', ana);

    expect(primera.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(segunda.body.proximaEn).toBe(primera.body.proximaEn);
    expect(e.enka.llamadas).toEqual([UID]);
  });

  it.each([
    [
      'UID inexistente o sin personajes públicos',
      new EnkaError('no_encontrado', 404),
      404,
      'uid_no_encontrado',
      undefined,
    ],
    [
      'mantenimiento',
      new EnkaError('mantenimiento', 424),
      503,
      'enka_no_disponible',
      undefined,
    ],
    [
      'falla',
      new EnkaError('no_disponible', null),
      503,
      'enka_no_disponible',
      undefined,
    ],
    [
      'pedido de frenar',
      new EnkaError('limite', 429, 300),
      503,
      'enka_no_disponible',
      '300',
    ],
  ])(
    'si Enka falla (%s) no cambia ningún dato',
    async (_n, error, estado, codigo, espera) => {
      await e.vincularYVerificar(ana, UID);
      avanzar(2 * MIN);
      e.enka.respuestas.set(UID, error);
      const antes = e.repo.estado();

      const respuesta = await e.post('/game-account/sync', ana);

      expect(respuesta.status).toBe(estado);
      expect(respuesta.body.codigo).toBe(codigo);
      expect(respuesta.headers['retry-after']).toBe(espera);
      expect(e.repo.estado()).toEqual(antes);
    },
  );

  it('si la base falla a mitad de la transacción no queda nada a medias', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [personajeEnka()] });
    avanzar(2 * MIN);
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        personajes: [
          personajeEnka(CAT.personaje, { level: 10 }),
          personajeEnka(CAT.trazacaminos),
        ],
      }),
    );
    const antes = e.repo.estado();
    const original = e.repo.transaccion.bind(e.repo);
    e.repo.transaccion = (trabajo) =>
      original(async (tx) => {
        const reemplazar = tx.reemplazarPorEnka.bind(tx);
        let llamadas = 0;
        tx.reemplazarPorEnka = async (...args) => {
          if (++llamadas === 2) throw new Error('falla a medias');
          return reemplazar(...args);
        };
        return trabajo(tx);
      });

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.status).toBe(503);
    expect(e.repo.estado()).toEqual(antes);
  });

  it('si desvincula mientras se consulta a Enka, no se escribe ningún personaje', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    avanzar(2 * MIN);
    e.enka.respuestas.set(UID, showcaseEnka(UID));
    const abrir = e.enka.cerrarPuerta();

    const sync = e.post('/game-account/sync', ana).then((r) => r);
    await esperar(() => e.enka.llamadas.length === 2);
    expect((await e.delete('/game-account', ana)).status).toBe(204);
    abrir();
    const respuesta = await sync;

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('cuenta_no_vinculada');
    expect(e.repo.cuentas).toEqual([]);
    expect(e.repo.personajesGuardados).toEqual([]);
  });

  it('si el UID pasó a otra cuenta mientras se consulta, no se escribe nada para la anterior', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    avanzar(2 * MIN);
    e.enka.respuestas.set(UID, showcaseEnka(UID));
    const abrir = e.enka.cerrarPuerta();

    const sync = e.post('/game-account/sync', ana).then((r) => r);
    await esperar(() => e.enka.llamadas.length === 2);
    // Termina el traspaso a Beto (se prueba completo en los tests anteriores).
    await e.repo.transaccion(async (tx) => {
      const anterior = (await tx.cuentaPorUid(UID))!;
      await tx.borrarCuenta(anterior.id);
      await tx.borrarPersonajesEnka(anterior.user_id);
      await tx.crearCuenta({
        user_id: beto.id,
        uid: UID,
        nickname: 'b',
        level: 1,
        verified_at: new Date(),
        synced_at: null,
        next_sync_at: null,
      });
    });
    abrir();
    const respuesta = await sync;

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('cuenta_no_vinculada');
    expect(e.repo.personajesGuardados).toEqual([]);
  });

  it('si Redis cae no se cambia ningún dato y responde 503', async () => {
    await e.vincularYVerificar(ana, UID);
    avanzar(2 * MIN);
    const antes = e.repo.estado();
    e.redis.caido = true;

    const respuesta = await e.post('/game-account/sync', ana);

    expect(respuesta.status).toBe(503);
    expect(e.repo.estado()).toEqual(antes);
  });
});

describe('POST /game-account/conflicts/:characterId (R33, R34)', () => {
  async function conConflicto() {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    const manual = e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      level: 40,
      relics: [],
    });
    const otro = e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.trazacaminos,
      level: 20,
      relics: [],
    });
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        personajes: [
          personajeEnka(CAT.personaje),
          personajeEnka(CAT.trazacaminos, { level: 60 }),
        ],
      }),
    );
    avanzar(2 * MIN);
    const sync = await e.post('/game-account/sync', ana);
    expect(sync.body.conflictos).toHaveLength(2);
    e.enka.llamadas.length = 0;
    return { manual, otro };
  }

  it('reemplaza por la versión de Enka, vuelve a ser de Enka y no consulta a Enka', async () => {
    const { otro } = await conConflicto();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(Object.keys(respuesta.body)).toEqual(['personaje']);
    expect(respuesta.body.personaje).toMatchObject({
      characterId: CAT.personaje,
      origen: 'enka',
      nivel: 80,
      eidolon: 2,
    });
    expect(respuesta.body.personaje.reliquias).toHaveLength(1);
    const guardado = e.repo.personajesGuardados.find(
      (p) => p.character_id === CAT.personaje,
    )!;
    expect(guardado.source).toBe('enka');
    expect(guardado.level).toBe(80);
    expect(guardado.relics.map((r) => r.source)).toEqual(['enka']);
    // El otro conflicto sigue pendiente y manual.
    expect(
      e.repo.personajesGuardados.find(
        (p) => p.character_id === CAT.trazacaminos,
      ),
    ).toEqual(otro);
    expect(e.enka.llamadas).toEqual([]);
  });

  it('aplicarlo dos veces responde 409 conflicto_vencido sin cambios; el otro conflicto sigue sirviendo', async () => {
    await conConflicto();
    expect(
      (await e.post(`/game-account/conflicts/${CAT.personaje}`, ana)).status,
    ).toBe(200);
    const antes = e.repo.estado();

    const repetida = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(repetida.status).toBe(409);
    expect(repetida.body).toEqual({
      message:
        'Esa comparación venció o ya no corresponde. Sincronizá de nuevo para verla.',
      codigo: 'conflicto_vencido',
    });
    expect(e.repo.estado()).toEqual(antes);
    expect(
      (await e.post(`/game-account/conflicts/${CAT.trazacaminos}`, ana)).status,
    ).toBe(200);
  });

  it('editar a mano el personaje después de comparar vence el conflicto y no pisa la edición', async () => {
    await conConflicto();
    avanzar(MIN);
    const edicion = await e
      .put(`/player-characters/${CAT.personaje}`, ana)
      .send({ nivel: 55 });
    expect(edicion.status).toBe(200);
    const antes = e.repo.estado();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'Esa comparación venció o ya no corresponde. Sincronizá de nuevo para verla.',
      codigo: 'conflicto_vencido',
    });
    expect(e.repo.estado()).toEqual(antes);
    expect(
      e.repo.personajesGuardados.find((p) => p.character_id === CAT.personaje),
    ).toMatchObject({ source: 'manual', level: 55 });
  });

  it('un conflicto guardado con el formato anterior se trata como vencido, sin error', async () => {
    await conConflicto();
    const guardado = JSON.parse(
      e.redis.valores.get(`enka:conflictos:${ana.id}`)!.valor,
    );
    // Antes cada entrada era la versión de Enka sola, sin la fecha de la versión manual.
    const anterior = Object.fromEntries(
      Object.entries(guardado.personajes).map(([id, c]) => [
        id,
        (c as { enka: unknown }).enka,
      ]),
    );
    e.redis.valores.set(`enka:conflictos:${ana.id}`, {
      valor: JSON.stringify({ ...guardado, personajes: anterior }),
      segundos: 100,
    });
    const antes = e.repo.estado();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('conflicto_vencido');
    expect(e.repo.estado()).toEqual(antes);
  });

  it('el conflicto guarda la fecha de la versión manual que se comparó', async () => {
    const { manual } = await conConflicto();
    const guardado = JSON.parse(
      e.redis.valores.get(`enka:conflictos:${ana.id}`)!.valor,
    );

    expect(guardado.personajes[String(CAT.personaje)]).toMatchObject({
      manualActualizadoEn: manual.updated_at.toISOString(),
      enka: { character_id: CAT.personaje, level: 80 },
    });
  });

  it('a los 30 minutos vence: 409 conflicto_vencido y nada cambia (R34)', async () => {
    await conConflicto();
    const antes = e.repo.estado();
    avanzar(30 * MIN + 1000);

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('conflicto_vencido');
    expect(e.repo.estado()).toEqual(antes);
  });

  it('un conflicto de otro usuario no se puede aplicar', async () => {
    await conConflicto();
    await e.vincularYVerificar(beto, UID_B, {
      personajes: [],
      mostrados: false,
    });
    const manualDeBeto = e.repo.sembrar(beto.id, 'manual', {
      character_id: CAT.personaje,
      level: 5,
    });
    const antes = e.repo.estado();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      beto,
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('conflicto_vencido');
    expect(e.repo.estado()).toEqual(antes);
    expect(e.repo.personajesGuardados).toContainEqual(manualDeBeto);
  });

  it('un conflicto de otro UID no se aplica', async () => {
    await conConflicto();
    const guardado = JSON.parse(
      e.redis.valores.get(`enka:conflictos:${ana.id}`)!.valor,
    );
    e.redis.valores.set(`enka:conflictos:${ana.id}`, {
      valor: JSON.stringify({ ...guardado, uid: UID_B }),
      segundos: 100,
    });
    const antes = e.repo.estado();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('conflicto_vencido');
    expect(e.repo.estado()).toEqual(antes);
  });

  it('si el personaje ya no es manual (se quitó o ya vino de Enka) responde 409', async () => {
    await conConflicto();
    e.repo.personajesGuardados = e.repo.personajesGuardados.filter(
      (p) => p.character_id !== CAT.personaje,
    );
    const antes = e.repo.estado();

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(409);
    expect(e.repo.estado()).toEqual(antes);
  });

  it('un id inválido responde 400', async () => {
    const respuesta = await e.post('/game-account/conflicts/abc', ana);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toEqual([
      'characterId debe ser un entero mayor o igual a 1',
    ]);
  });

  it('la sincronización siguiente reemplaza la lista de conflictos', async () => {
    await conConflicto();
    // El jugador resolvió a mano ambos en el juego: ya son iguales y no hay conflicto.
    e.repo.personajesGuardados = [];
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.personaje });
    e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.trazacaminos,
      level: 60,
    });
    avanzar(2 * MIN);

    const sync = await e.post('/game-account/sync', ana);

    expect(sync.body.conflictos).toEqual([]);
    expect(e.redis.valores.has(`enka:conflictos:${ana.id}`)).toBe(false);
    expect(
      (await e.post(`/game-account/conflicts/${CAT.personaje}`, ana)).status,
    ).toBe(409);
  });
});

describe('DELETE /game-account (R24)', () => {
  it('borra el vínculo, los personajes de Enka, el pendiente y los conflictos; los manuales quedan', async () => {
    await e.vincularYVerificar(ana, UID, {
      personajes: [
        personajeEnka(CAT.personaje),
        personajeEnka(CAT.trazacaminos),
      ],
    });
    const manual = e.repo.sembrar(ana.id, 'manual', { character_id: 4242 });
    e.repo.personajesGuardados = e.repo.personajesGuardados.filter(
      (p) => p.character_id !== CAT.personaje,
    );
    e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      level: 1,
      relics: [],
    });
    avanzar(2 * MIN);
    await e.post('/game-account/sync', ana);
    expect(e.redis.valores.has(`enka:conflictos:${ana.id}`)).toBe(true);
    await e.post('/game-account/link', ana).send({ uid: UID_B });
    const deBeto = await e.vincularYVerificar(beto, UID_B, {
      personajes: [personajeEnka(1001)],
    });
    const antesBeto = structuredClone(
      e.repo.personajesGuardados.filter((p) => p.user_id === beto.id),
    );
    expect(deBeto.cuenta.uid).toBe(UID_B);

    const respuesta = await e.delete('/game-account', ana);

    expect(respuesta.status).toBe(204);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.text).toBe('');
    expect(e.repo.cuentas.map((c) => c.user_id)).toEqual([beto.id]);
    expect(
      e.repo.personajesGuardados
        .filter((p) => p.user_id === ana.id)
        .map((p) => [p.character_id, p.source])
        .sort(),
    ).toEqual(
      [
        [CAT.personaje, 'manual'],
        [4242, 'manual'],
      ].sort(),
    );
    expect(
      e.repo.personajesGuardados.find((p) => p.character_id === 4242),
    ).toEqual(manual);
    expect(
      e.repo.personajesGuardados.filter((p) => p.user_id === beto.id),
    ).toEqual(antesBeto);
    expect(e.redis.valores.has(`enka:vinculo:${ana.id}`)).toBe(false);
    expect(e.redis.valores.has(`enka:conflictos:${ana.id}`)).toBe(false);
    expect(e.redis.valores.has(`enka:vinculo:${beto.id}`)).toBe(false);
    expect((await e.get('/game-account', ana)).body).toEqual({
      cuenta: null,
      pendiente: null,
    });
  });

  it('sin vínculo también responde 204 y no cambia nada', async () => {
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.personaje });
    const antes = e.repo.estado();

    const respuesta = await e.delete('/game-account', ana);

    expect(respuesta.status).toBe(204);
    expect(e.repo.estado()).toEqual(antes);
  });

  it('si la base falla no cambia nada y responde 503', async () => {
    await e.vincularYVerificar(ana, UID);
    const antes = e.repo.estado();
    e.repo.caido = true;

    const respuesta = await e.delete('/game-account', ana);

    expect(respuesta.status).toBe(503);
    e.repo.caido = false;
    expect(e.repo.estado()).toEqual(antes);
  });

  it('después de desvincular se puede vincular otro UID', async () => {
    await e.vincularYVerificar(ana, UID);
    await e.delete('/game-account', ana);

    const cuerpo = await e.vincularYVerificar(ana, UID_B);

    expect(cuerpo.cuenta.uid).toBe(UID_B);
  });
});

describe('aislamiento entre usuarios', () => {
  it('lo que hace una cuenta nunca lee ni cambia los datos de otra', async () => {
    await e.vincularYVerificar(ana, UID, {
      personajes: [personajeEnka(CAT.personaje)],
    });
    await e.vincularYVerificar(beto, UID_B, {
      personajes: [personajeEnka(CAT.trazacaminos)],
    });
    const deBeto = () =>
      structuredClone([
        e.repo.cuentas.find((c) => c.user_id === beto.id),
        e.repo.personajesGuardados.filter((p) => p.user_id === beto.id),
        e.redis.valores.get(`enka:vinculo:${beto.id}`),
      ]);
    const antes = deBeto();

    avanzar(2 * MIN);
    e.enka.respuestas.set(
      UID,
      showcaseEnka(UID, {
        personajes: [personajeEnka(CAT.personaje, { level: 10 })],
      }),
    );
    await e.post('/game-account/sync', ana);
    await e.delete(`/player-characters/${CAT.trazacaminos}`, ana);
    await e.post(`/game-account/conflicts/${CAT.trazacaminos}`, ana);
    expect((await e.get('/game-account', ana)).body.cuenta.uid).toBe(UID);
    await e.delete('/game-account', ana);

    expect(deBeto()).toEqual(antes);
    expect((await e.get('/game-account', beto)).body.cuenta.uid).toBe(UID_B);
  });
});

describe('bloqueo de los personajes del usuario (R31, R32)', () => {
  it('verificar toma el del UID, el de la cuenta y recién después el de los personajes', async () => {
    await e.vincularYVerificar(ana, UID);

    expect(e.repo.transacciones).toEqual([['uid', 'cuenta', 'personajes']]);
  });

  it('sincronizar toma el de la cuenta y después el de los personajes', async () => {
    await e.vincularYVerificar(ana, UID);
    e.repo.transacciones.length = 0;
    avanzar(2 * MIN);

    await e.post('/game-account/sync', ana);

    expect(e.repo.transacciones).toEqual([['cuenta', 'personajes']]);
  });

  it('resolver un conflicto toma el de la cuenta y después el de los personajes', async () => {
    await e.vincularYVerificar(ana, UID, { personajes: [], mostrados: false });
    e.repo.sembrar(ana.id, 'manual', {
      character_id: CAT.personaje,
      level: 40,
    });
    e.enka.respuestas.set(UID, showcaseEnka(UID));
    avanzar(2 * MIN);
    await e.post('/game-account/sync', ana);
    e.repo.transacciones.length = 0;

    const respuesta = await e.post(
      `/game-account/conflicts/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(200);
    expect(e.repo.transacciones).toEqual([['cuenta', 'personajes']]);
  });

  it('guardar a mano toma solo el de los personajes', async () => {
    await e.put(`/player-characters/${CAT.personaje}`, ana).send({ nivel: 1 });

    expect(e.repo.transacciones).toEqual([['personajes']]);
  });

  it('un traspaso toma el de los personajes del dueño anterior después de borrar su cuenta, nunca antes', async () => {
    await e.vincularYVerificar(ana, UID);
    e.repo.transacciones.length = 0;
    // La respuesta guardada de Enka es la de Ana y no lleva el código de Beto.
    avanzar(2 * MIN);

    await e.vincularYVerificar(beto, UID);

    expect(e.repo.transacciones).toEqual([
      ['uid', 'cuenta', 'personajes', 'borrar-cuenta', 'personajes'],
    ]);
  });

  it('desvincular toma la cuenta y después los personajes', async () => {
    await e.vincularYVerificar(ana, UID);
    e.repo.transacciones.length = 0;

    await e.delete('/game-account', ana);

    expect(e.repo.transacciones).toEqual([
      ['cuenta', 'borrar-cuenta', 'personajes'],
    ]);
  });

  it('quitar un personaje toma el de los personajes', async () => {
    e.repo.sembrar(ana.id, 'manual', { character_id: CAT.personaje });

    const respuesta = await e.delete(
      `/player-characters/${CAT.personaje}`,
      ana,
    );

    expect(respuesta.status).toBe(204);
    expect(e.repo.transacciones).toEqual([['personajes']]);
  });
});
