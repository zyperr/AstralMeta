import { readFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnkaClient } from './enka.client.js';
import { EnkaError } from './enka.errors.js';

const UID = '600000000';
const fixture = JSON.parse(
  readFileSync(
    new URL('../../test/fixtures/enka-showcase.json', import.meta.url),
    'utf8',
  ),
);
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

type Body = Record<string, unknown>;
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, ...init });

/** Cliente con un fetch falso que responde siempre con lo que arma `make`. */
function clientWith(make: () => Response | Promise<Response>) {
  const fetchFn = vi.fn<FetchFn>(async () => make());
  return {
    client: new EnkaClient(fetchFn as unknown as typeof fetch),
    fetchFn,
  };
}

const responding = (body: unknown, init: ResponseInit = {}) =>
  clientWith(() => json(body, init));

/** Respuesta mínima válida para armar casos a mano. */
function minimal(avatars: unknown[] = [], extra: Body = {}, top: Body = {}) {
  return {
    detailInfo: {
      uid: Number(UID),
      level: 10,
      nickname: 'Jugador',
      isDisplayAvatar: true,
      avatarDetailList: avatars,
      ...extra,
    },
    ttl: 60,
    uid: UID,
    ...top,
  };
}

const avatar = (extra: Body = {}) => ({
  avatarId: 1001,
  level: 80,
  skillTreeList: [],
  relicList: [],
  ...extra,
});

const relic = (extra: Body = {}) => ({
  tid: 61011,
  type: 1,
  mainAffixId: 1,
  subAffixList: [],
  ...extra,
});

async function motivoDe(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(EnkaError);
    return error as EnkaError;
  }
  throw new Error('se esperaba un EnkaError');
}

let logs: string[];
beforeEach(() => {
  logs = [];
  for (const method of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
    vi.spyOn(Logger.prototype, method).mockImplementation(
      (...args: unknown[]) => {
        logs.push(
          args.map((a) => (a instanceof Error ? a.stack : String(a))).join(' '),
        );
      },
    );
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('EnkaClient.showcase: pedido', () => {
  it('consulta el host fijo con User-Agent propio, sin seguir redirecciones y con límite de tiempo', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://astralmeta.example');
    const { client, fetchFn } = responding(fixture);

    await client.showcase(UID);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`https://enka.network/api/hsr/uid/${UID}`);
    expect(init?.method ?? 'GET').toBe('GET');
    expect(init?.redirect).toBe('error');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const headers = new Headers(init?.headers);
    expect(headers.get('user-agent')).toMatch(
      /^AstralMeta\/\d+\.\d+\.\d+\S* \(\+https:\/\/astralmeta\.example\)$/,
    );
  });

  it('sin NEXT_PUBLIC_SITE_URL el User-Agent cita el repositorio', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    const { client, fetchFn } = responding(fixture);

    await client.showcase(UID);

    const headers = new Headers(fetchFn.mock.calls[0][1]?.headers);
    expect(headers.get('user-agent')).toMatch(
      /^AstralMeta\/\S+ \(\+https:\/\/github\.com\/zyperr\/AstralMeta\)$/,
    );
  });

  it.each([
    '12345678',
    '1234567890',
    '012345678',
    '60000000a',
    ' 60000000',
    '',
  ])('rechaza el UID %j sin consultar', async (uid) => {
    const { client, fetchFn } = responding(fixture);

    const error = await motivoDe(client.showcase(uid));

    expect(error.motivo).toBe('uid_invalido');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('rechaza un UID que no es texto sin consultar', async () => {
    const { client, fetchFn } = responding(fixture);

    const error = await motivoDe(client.showcase(600000000 as never));

    expect(error.motivo).toBe('uid_invalido');
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('EnkaClient.showcase: modelo', () => {
  it('traduce la respuesta real a nuestro modelo', async () => {
    const { client } = responding(fixture);

    const showcase = await client.showcase(UID);

    expect(showcase).toMatchObject({
      uid: UID,
      apodo: 'Jugador',
      nivel: 65,
      firma: null,
      ttlSegundos: 60,
      mostrados: true,
    });
    expect(showcase.personajes.map((p) => p.variant_id)).toEqual([
      1112, 1405, 1304, 1303, 1102, 8005, 1101, 1004,
    ]);
    expect(showcase.personajes.flatMap((p) => p.relics)).toHaveLength(48);
    expect(
      showcase.personajes.flatMap((p) =>
        p.relics.flatMap((r) => r.sub_affixes),
      ),
    ).toHaveLength(184);
    for (const personaje of showcase.personajes) {
      expect(personaje.relics.map((r) => r.slot).sort()).toEqual([
        'BODY',
        'FOOT',
        'HAND',
        'HEAD',
        'NECK',
        'OBJECT',
      ]);
    }

    const trazacaminos = showcase.personajes[5];
    expect(trazacaminos).toEqual({
      character_id: 8005,
      variant_id: 8005,
      level: 80,
      promotion: 6,
      eidolon: 2,
      enhanced_id: null,
      traces: [
        { point_id: 8005001, level: 1 },
        { point_id: 8005002, level: 6 },
        { point_id: 8005003, level: 6 },
        { point_id: 8005004, level: 6 },
        { point_id: 8005007, level: 1 },
        { point_id: 8005201, level: 1 },
        { point_id: 8005204, level: 1 },
      ],
      light_cone_id: 21018,
      light_cone_level: 60,
      light_cone_promotion: 4,
      light_cone_superimposition: 3,
      relics: expect.any(Array),
    });
    expect(trazacaminos.relics.find((r) => r.slot === 'HEAD')).toEqual({
      slot: 'HEAD',
      relic_id: 61181,
      level: 10,
      main_affix_id: 1,
      sub_affixes: [
        { affix_id: 4, count: 1, steps: 0 },
        { affix_id: 6, count: 2, steps: 1 },
        { affix_id: 7, count: 2, steps: 2 },
        { affix_id: 12, count: 1, steps: 0 },
      ],
    });

    const mejorado = showcase.personajes[7];
    expect(mejorado).toMatchObject({
      character_id: 1004,
      enhanced_id: 1,
      eidolon: 1,
      level: 70,
      promotion: 5,
    });
    expect(mejorado.traces[0]).toEqual({ point_id: 11004001, level: 4 });
  });

  it('completa con 0 los campos que Enka omite', async () => {
    const { client } = responding(
      minimal(
        [
          avatar({
            equipment: { tid: 20000, level: 1, rank: 1 },
            relicList: [
              relic({ subAffixList: [{ affixId: 3, cnt: 2 }] }),
              relic({ type: 6, tid: 63001, level: 15 }),
            ],
            skillTreeList: [{ pointId: 1001001, level: 1 }],
          }),
        ],
        { level: undefined },
      ),
    );

    const { personajes, nivel } = await client.showcase(UID);

    expect(nivel).toBe(0);
    expect(personajes).toHaveLength(1);
    expect(personajes[0]).toMatchObject({
      character_id: 1001,
      promotion: 0,
      eidolon: 0,
      enhanced_id: null,
      light_cone_id: 20000,
      light_cone_level: 1,
      light_cone_promotion: 0,
      light_cone_superimposition: 1,
    });
    expect(personajes[0].relics[0]).toMatchObject({
      slot: 'HEAD',
      level: 0,
      sub_affixes: [{ affix_id: 3, count: 2, steps: 0 }],
    });
    expect(personajes[0].relics[1]).toMatchObject({
      slot: 'OBJECT',
      level: 15,
    });
  });

  it('un personaje sin cono lo deja con los cuatro campos en null', async () => {
    const { client } = responding(minimal([avatar()]));

    const { personajes } = await client.showcase(UID);

    expect(personajes[0]).toMatchObject({
      light_cone_id: null,
      light_cone_level: null,
      light_cone_promotion: null,
      light_cone_superimposition: null,
    });
  });

  it('saca la ranura de `type` y no del id de la pieza', async () => {
    const tipos = [1, 2, 3, 4, 5, 6].map((type) =>
      relic({ type, tid: 69990 + (7 - type) }),
    );
    const { client } = responding(minimal([avatar({ relicList: tipos })]));

    const { personajes } = await client.showcase(UID);

    expect(personajes[0].relics.map((r) => r.slot)).toEqual([
      'HEAD',
      'HAND',
      'BODY',
      'FOOT',
      'NECK',
      'OBJECT',
    ]);
  });

  it('un personaje repetido (apoyo y perfil) cuenta una vez y gana el del perfil', async () => {
    const { client } = responding(
      minimal([
        avatar({ avatarId: 1304, level: 10, _assist: true }),
        avatar({ avatarId: 1303, level: 80 }),
        avatar({ avatarId: 1304, level: 75 }),
      ]),
    );

    const { personajes } = await client.showcase(UID);

    expect(personajes.map((p) => [p.character_id, p.level])).toEqual([
      [1304, 75],
      [1303, 80],
    ]);
  });

  it('el Trazacaminos par usa el id impar y sus trazas con prefijo impar, y conserva su variante', async () => {
    const { client } = responding(
      minimal([
        avatar({
          avatarId: 8006,
          skillTreeList: [
            { pointId: 8006001, level: 1 },
            { pointId: 8006204, level: 1 },
          ],
        }),
      ]),
    );

    const { personajes } = await client.showcase(UID);

    expect(personajes).toHaveLength(1);
    expect(personajes[0].character_id).toBe(8005);
    expect(personajes[0].variant_id).toBe(8006);
    expect(personajes[0].traces).toEqual([
      { point_id: 8005001, level: 1 },
      { point_id: 8005204, level: 1 },
    ]);
  });

  it('las dos variantes del Trazacaminos cuentan como el mismo personaje', async () => {
    const { client } = responding(
      minimal([
        avatar({ avatarId: 8005, _assist: true }),
        avatar({ avatarId: 8006, level: 70 }),
      ]),
    );

    const { personajes } = await client.showcase(UID);

    expect(personajes).toHaveLength(1);
    expect(personajes[0]).toMatchObject({
      character_id: 8005,
      variant_id: 8006,
      level: 70,
    });
  });

  it('una firma ausente es null y una presente se devuelve tal cual', async () => {
    const sinFirma = responding(minimal([avatar()]));
    expect((await sinFirma.client.showcase(UID)).firma).toBeNull();

    const conFirma = responding(
      minimal([avatar()], { signature: '<color=#fff>AM-ABC234</color>' }),
    );
    expect((await conFirma.client.showcase(UID)).firma).toBe(
      '<color=#fff>AM-ABC234</color>',
    );
  });

  it('un showcase oculto o vacío devuelve mostrados false y sin personajes', async () => {
    const oculto = responding(
      minimal(undefined as never, {
        isDisplayAvatar: false,
        avatarDetailList: undefined,
      }),
    );
    expect(await oculto.client.showcase(UID)).toMatchObject({
      mostrados: false,
      personajes: [],
    });

    const vacio = responding(minimal([]));
    expect(await vacio.client.showcase(UID)).toMatchObject({
      mostrados: true,
      personajes: [],
    });
  });
});

describe('EnkaClient.showcase: ttl', () => {
  it.each([
    [5, 60],
    [60, 60],
    [120, 120],
    [3600, 3600],
    [99999, 3600],
  ])('ttl %s queda en %s segundos', async (ttl, esperado) => {
    const { client } = responding(minimal([], {}, { ttl }));
    expect((await client.showcase(UID)).ttlSegundos).toBe(esperado);
  });

  it('sin ttl usa 60 segundos', async () => {
    const { client } = responding(minimal([], {}, { ttl: undefined }));
    expect((await client.showcase(UID)).ttlSegundos).toBe(60);
  });

  it('un ttl que no es número rechaza la respuesta', async () => {
    const { client } = responding(minimal([], {}, { ttl: '60' }));
    expect((await motivoDe(client.showcase(UID))).motivo).toBe('no_disponible');
  });
});

describe('EnkaClient.showcase: errores HTTP', () => {
  it.each([
    [400, 'uid_invalido'],
    [404, 'no_encontrado'],
    [424, 'mantenimiento'],
    [429, 'limite'],
    [500, 'no_disponible'],
    [502, 'no_disponible'],
    [503, 'no_disponible'],
    [403, 'no_disponible'],
    [418, 'no_disponible'],
  ])('el estado %s es %s', async (status, motivo) => {
    const { client } = clientWith(() => new Response('{}', { status }));

    const error = await motivoDe(client.showcase(UID));

    expect(error.motivo).toBe(motivo);
    expect(error.estado).toBe(status);
  });

  it.each([
    ['120', 120],
    ['60', 60],
    ['3600', 3600],
    ['5', 60],
    ['0', 60],
    ['999999', 3600],
    ['abc', 60],
    ['-30', 60],
    ['1.5', 60],
  ])('Retry-After %j da una espera de %s segundos', async (header, espera) => {
    const { client } = clientWith(
      () =>
        new Response('{}', { status: 429, headers: { 'retry-after': header } }),
    );

    const error = await motivoDe(client.showcase(UID));

    expect(error.motivo).toBe('limite');
    expect(error.esperaSegundos).toBe(espera);
  });

  it('un 429 sin Retry-After espera 60 segundos', async () => {
    const { client } = clientWith(() => new Response('{}', { status: 429 }));
    expect((await motivoDe(client.showcase(UID))).esperaSegundos).toBe(60);
  });

  it('Retry-After como fecha HTTP se convierte en segundos y se acota', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { client } = clientWith(
      () =>
        new Response('{}', {
          status: 429,
          headers: { 'retry-after': 'Thu, 01 Jan 2026 00:10:00 GMT' },
        }),
    );

    expect((await motivoDe(client.showcase(UID))).esperaSegundos).toBe(600);
  });

  it('un error de red es no_disponible', async () => {
    const { client } = clientWith(() => {
      throw new TypeError('fetch failed');
    });

    const error = await motivoDe(client.showcase(UID));

    expect(error.motivo).toBe('no_disponible');
    expect(error.estado).toBeNull();
  });

  it('una redirección se rechaza: pide redirect error y el fallo es no_disponible', async () => {
    const fetchFn = vi.fn<FetchFn>(async (_url, init) => {
      if (init?.redirect === 'error') {
        throw new TypeError('fetch failed');
      }
      return json(fixture);
    });
    const client = new EnkaClient(fetchFn as unknown as typeof fetch);

    const error = await motivoDe(client.showcase(UID));

    expect(error.motivo).toBe('no_disponible');
  });

  it('una respuesta marcada como redirigida se rechaza aunque venga con 200', async () => {
    const { client } = clientWith(() => {
      const res = json(fixture);
      Object.defineProperty(res, 'redirected', { value: true });
      return res;
    });

    expect((await motivoDe(client.showcase(UID))).motivo).toBe('no_disponible');
  });
});

describe('EnkaClient.showcase: tiempo y tamaño', () => {
  it('corta a los 10 segundos si el cuerpo sigue llegando', async () => {
    vi.useFakeTimers();
    let cancelado = false;
    const { client } = clientWith(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"detailInfo":'));
            },
            cancel() {
              cancelado = true;
            },
          }),
          { status: 200 },
        ),
    );

    const resultado = motivoDe(client.showcase(UID));
    await vi.advanceTimersByTimeAsync(9_999);
    expect(cancelado).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((await resultado).motivo).toBe('no_disponible');
    expect(cancelado).toBe(true);
  });

  it('corta a los 10 segundos si ni siquiera llegan los encabezados', async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn<FetchFn>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const client = new EnkaClient(fetchFn as unknown as typeof fetch);

    const resultado = motivoDe(client.showcase(UID));
    await vi.advanceTimersByTimeAsync(10_000);

    expect((await resultado).motivo).toBe('no_disponible');
  });

  it('rechaza un cuerpo de más de 1 MB sin leerlo entero', async () => {
    let leidos = 0;
    let cancelado = false;
    const { client } = clientWith(
      () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              leidos++;
              controller.enqueue(new Uint8Array(256 * 1024).fill(32));
            },
            cancel() {
              cancelado = true;
            },
          }),
          { status: 200 },
        ),
    );

    const error = await motivoDe(client.showcase(UID));

    expect(error.motivo).toBe('no_disponible');
    expect(cancelado).toBe(true);
    expect(leidos).toBeLessThan(10);
  });

  it('rechaza por Content-Length mayor a 1 MB sin leer el cuerpo', async () => {
    let leido = false;
    const { client } = clientWith(
      () =>
        new Response(
          new ReadableStream(
            {
              pull(controller) {
                leido = true;
                controller.close();
              },
            },
            { highWaterMark: 0 },
          ),
          {
            status: 200,
            headers: { 'content-length': String(1024 * 1024 + 1) },
          },
        ),
    );

    expect((await motivoDe(client.showcase(UID))).motivo).toBe('no_disponible');
    expect(leido).toBe(false);
  });

  it('acepta una respuesta de justo 1 MB', async () => {
    const relleno = ' '.repeat(1024 * 1024 - JSON.stringify(minimal()).length);
    const { client } = clientWith(
      () => new Response(JSON.stringify(minimal()) + relleno, { status: 200 }),
    );

    expect((await client.showcase(UID)).mostrados).toBe(true);
  });
});

describe('EnkaClient.showcase: validación (R17)', () => {
  it.each([
    ['JSON inválido', '{"detailInfo":'],
    ['texto vacío', ''],
    ['un arreglo', '[]'],
    ['null', 'null'],
    ['sin detailInfo', '{"ttl":60}'],
  ])('rechaza %s', async (_nombre, cuerpo) => {
    const { client } = clientWith(() => new Response(cuerpo, { status: 200 }));

    expect((await motivoDe(client.showcase(UID))).motivo).toBe('no_disponible');
  });

  const cambios: [string, (raw: any) => void][] = [
    ['apodo que no es texto', (r) => (r.detailInfo.nickname = 5)],
    ['sin apodo', (r) => delete r.detailInfo.nickname],
    ['nivel de cuenta negativo', (r) => (r.detailInfo.level = -1)],
    ['nivel de cuenta fraccionario', (r) => (r.detailInfo.level = 1.5)],
    [
      'isDisplayAvatar que no es booleano',
      (r) => (r.detailInfo.isDisplayAvatar = 'si'),
    ],
    ['firma que no es texto', (r) => (r.detailInfo.signature = 12)],
    ['UID de otra cuenta', (r) => (r.detailInfo.uid = 600000001)],
    [
      'lista de personajes que no es arreglo',
      (r) => (r.detailInfo.avatarDetailList = {}),
    ],
    [
      'personaje que no es objeto',
      (r) => (r.detailInfo.avatarDetailList[2] = 'x'),
    ],
    ['avatarId cero', (r) => (r.detailInfo.avatarDetailList[1].avatarId = 0)],
    [
      'avatarId como texto',
      (r) => (r.detailInfo.avatarDetailList[1].avatarId = '1405'),
    ],
    [
      'nivel de personaje 81',
      (r) => (r.detailInfo.avatarDetailList[0].level = 81),
    ],
    [
      'personaje sin nivel',
      (r) => delete r.detailInfo.avatarDetailList[0].level,
    ],
    ['ascensión 7', (r) => (r.detailInfo.avatarDetailList[0].promotion = 7)],
    ['Eidolón 7', (r) => (r.detailInfo.avatarDetailList[4].rank = 7)],
    [
      'enhancedId negativo',
      (r) => (r.detailInfo.avatarDetailList[4].enhancedId = -1),
    ],
    [
      'trazas que no son arreglo',
      (r) => (r.detailInfo.avatarDetailList[0].skillTreeList = 3),
    ],
    [
      'traza sin pointId',
      (r) => delete r.detailInfo.avatarDetailList[0].skillTreeList[0].pointId,
    ],
    [
      'traza con nivel 0',
      (r) => (r.detailInfo.avatarDetailList[0].skillTreeList[0].level = 0),
    ],
    [
      'traza repetida',
      (r) =>
        (r.detailInfo.avatarDetailList[0].skillTreeList[1] = {
          ...r.detailInfo.avatarDetailList[0].skillTreeList[0],
        }),
    ],
    [
      'cono con superposición 6',
      (r) => (r.detailInfo.avatarDetailList[0].equipment.rank = 6),
    ],
    [
      'cono con superposición 0',
      (r) => (r.detailInfo.avatarDetailList[0].equipment.rank = 0),
    ],
    [
      'cono sin tid',
      (r) => delete r.detailInfo.avatarDetailList[0].equipment.tid,
    ],
    [
      'cono de nivel 81',
      (r) => (r.detailInfo.avatarDetailList[0].equipment.level = 81),
    ],
    [
      'cono con ascensión 7',
      (r) => (r.detailInfo.avatarDetailList[0].equipment.promotion = 7),
    ],
    [
      'cono que no es objeto',
      (r) => (r.detailInfo.avatarDetailList[0].equipment = 'x'),
    ],
    [
      'reliquias que no son arreglo',
      (r) => (r.detailInfo.avatarDetailList[0].relicList = null),
    ],
    [
      'siete reliquias',
      (r) =>
        r.detailInfo.avatarDetailList[0].relicList.push(
          clone(r.detailInfo.avatarDetailList[0].relicList[0]),
        ),
    ],
    [
      'reliquia de tipo 0',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].type = 0),
    ],
    [
      'reliquia de tipo 7',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].type = 7),
    ],
    [
      'ranura repetida',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].type = 1),
    ],
    [
      'reliquia de nivel 16',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].level = 16),
    ],
    [
      'reliquia de nivel negativo',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].level = -1),
    ],
    [
      'reliquia sin tid',
      (r) => delete r.detailInfo.avatarDetailList[7].relicList[3].tid,
    ],
    [
      'reliquia con mainAffixId como texto',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].mainAffixId = '1'),
    ],
    [
      'reliquia sin mainAffixId',
      (r) => delete r.detailInfo.avatarDetailList[7].relicList[3].mainAffixId,
    ],
    [
      'substats que no son arreglo',
      (r) => (r.detailInfo.avatarDetailList[7].relicList[3].subAffixList = {}),
    ],
    [
      'cinco substats',
      (r) =>
        (r.detailInfo.avatarDetailList[7].relicList[3].subAffixList = [
          1, 2, 3, 4, 5,
        ].map((affixId) => ({ affixId, cnt: 1 }))),
    ],
    [
      'substat con cnt 0',
      (r) =>
        (r.detailInfo.avatarDetailList[7].relicList[3].subAffixList[0].cnt = 0),
    ],
    [
      'substat con step negativo',
      (r) =>
        (r.detailInfo.avatarDetailList[7].relicList[3].subAffixList[0].step =
          -1),
    ],
    [
      'substat sin affixId',
      (r) =>
        delete r.detailInfo.avatarDetailList[7].relicList[3].subAffixList[0]
          .affixId,
    ],
    [
      'substat repetido',
      (r) =>
        (r.detailInfo.avatarDetailList[7].relicList[3].subAffixList[1].affixId =
          r.detailInfo.avatarDetailList[7].relicList[3].subAffixList[0].affixId),
    ],
  ];

  it.each(cambios)(
    'un solo campo inválido (%s) rechaza la respuesta entera',
    async (_nombre, mutar) => {
      const raw = clone(fixture);
      mutar(raw);
      const { client } = responding(raw);

      const error = await motivoDe(client.showcase(UID));

      expect(error.motivo).toBe('no_disponible');
    },
  );
});

describe('EnkaClient.showcase: registros', () => {
  const SECRETO = {
    uid: '123456789',
    apodo: 'ApodoPrivadoXYZ',
    firma: 'FirmaPrivadaXYZ AM-ZZZ999',
  };

  const conDatos = (extra: Body = {}) =>
    minimal(
      [avatar(extra)],
      {
        uid: Number(SECRETO.uid),
        nickname: SECRETO.apodo,
        signature: SECRETO.firma,
      },
      { uid: SECRETO.uid },
    );

  function sinDatosPersonales() {
    expect(logs.length).toBeGreaterThan(0);
    for (const linea of logs) {
      for (const valor of Object.values(SECRETO)) {
        expect(linea).not.toContain(valor);
      }
      expect(linea).not.toContain('AM-ZZZ999');
    }
  }

  it('al rechazar una respuesta inválida loguea el motivo sin UID, apodo ni firma', async () => {
    const { client } = responding(conDatos({ level: 999 }));

    await motivoDe(client.showcase(SECRETO.uid));

    sinDatosPersonales();
    expect(logs.join(' ')).toContain('no_disponible');
  });

  it.each([400, 404, 424, 429, 500])(
    'con el estado %s loguea motivo y estado sin datos personales',
    async (status) => {
      const { client } = clientWith(() => new Response('{}', { status }));

      await motivoDe(client.showcase(SECRETO.uid));

      sinDatosPersonales();
      expect(logs.join(' ')).toContain(String(status));
    },
  );

  it('ante un error de red y de tiempo no filtra datos personales', async () => {
    const { client } = clientWith(() => {
      throw new TypeError(
        `fetch failed https://enka.network/api/hsr/uid/${SECRETO.uid}`,
      );
    });

    await motivoDe(client.showcase(SECRETO.uid));

    sinDatosPersonales();
  });

  it('una respuesta válida no deja datos personales en el registro', async () => {
    const { client } = responding(conDatos());

    await client.showcase(SECRETO.uid);

    for (const linea of logs) {
      for (const valor of Object.values(SECRETO)) {
        expect(linea).not.toContain(valor);
      }
    }
  });

  it('el mensaje del error tampoco lleva el UID', async () => {
    const { client } = clientWith(() => new Response('{}', { status: 404 }));

    const error = await motivoDe(client.showcase(SECRETO.uid));

    expect(error.message).not.toContain(SECRETO.uid);
  });
});
