import { Logger } from '@nestjs/common';
import {
  EnemyImageStoreError,
  type EnemyImageStore,
} from './cloudinary-store.js';
import { EnemyImagesService } from './enemy-images.service.js';
import { spriteDownloadUrl, type SpriteSource } from './enemy-sprites.js';

const WIKI = 'https://static.wikia.nocookie.net/hsr/enemy.png';
const figure = (id: number): SpriteSource => ({
  kind: 'figure',
  file: `Monster_${id}.png`,
});
const icon = (id: number): SpriteSource => ({
  kind: 'icon',
  file: `Monster_${id}.png`,
});
const cdn = (publicId: string) =>
  `https://res.cloudinary.com/test/image/upload/${publicId}`;

function fakeStore(
  options: {
    listed?: string[];
    list?: () => Promise<Set<string>>;
    upload?: () => Promise<void>;
    manual?: Record<number, string>;
    listManual?: () => Promise<Map<number, string>>;
    folder?: { publicId: string; name: string }[];
    listFolder?: () => Promise<{ publicId: string; name: string }[]>;
  } = {},
) {
  const store = {
    listPublicIds: vi.fn(
      options.list ?? (() => Promise.resolve(new Set(options.listed ?? []))),
    ),
    upload: vi.fn<EnemyImageStore['upload']>(
      options.upload ?? (() => Promise.resolve()),
    ),
    listManual: vi.fn(
      options.listManual ??
        (() =>
          Promise.resolve(
            new Map(
              Object.entries(options.manual ?? {}).map(
                ([id, publicId]) => [Number(id), publicId] as const,
              ),
            ),
          )),
    ),
    listFolder: vi.fn(
      options.listFolder ?? (() => Promise.resolve(options.folder ?? [])),
    ),
    deliveryUrl: vi.fn((publicId: string) => cdn(publicId)),
  };
  return store satisfies EnemyImageStore;
}

const pngResponse = () => ({
  ok: true,
  status: 200,
  headers: new Headers({ 'content-type': 'image/png' }),
  arrayBuffer: () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer),
});
const statusResponse = (status: number) => ({
  ok: false,
  status,
  headers: new Headers(),
  arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
});

/** fetch simulado: las URLs en `missing` dan 404, el resto devuelve un PNG. */
function fakeFetch(missing: string[] = []) {
  return vi.fn((url: string) =>
    Promise.resolve(
      missing.includes(url) ? statusResponse(404) : pngResponse(),
    ),
  );
}

function setup(
  store: ReturnType<typeof fakeStore> | null,
  fetchMock = fakeFetch(),
) {
  const service = new EnemyImagesService();
  service.store = store;
  service.fetchFn = fetchMock as unknown as typeof fetch;
  service.retryPauseMs = 0;
  return service;
}

const run = (
  service: EnemyImagesService,
  sprites: Record<number, SpriteSource[]>,
  extra: {
    fallback?: Record<number, string | null>;
    stored?: Record<number, string | null>;
  } = {},
) => {
  const ids = Object.keys(sprites).map(Number);
  return service.resolveIcons({
    enemyIds: ids,
    sprites: new Map(ids.map((id) => [id, sprites[id]])),
    fallbackIcons: new Map(ids.map((id) => [id, extra.fallback?.[id] ?? null])),
    storedIcons: new Map(ids.map((id) => [id, extra.stored?.[id] ?? null])),
  });
};

describe('EnemyImagesService', () => {
  it('elige la figura (ImagePath) y la sube a Cloudinary', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch();
    const { icons, stats } = await run(setup(store, fetchMock), {
      1: [figure(1), icon(1)],
    });

    expect(icons.get(1)).toBe(cdn('astralmeta/enemies/Monster_1'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(spriteDownloadUrl(figure(1)));
    expect(store.upload).toHaveBeenCalledTimes(1);
    expect(store.upload.mock.calls[0][1]).toBe('astralmeta/enemies/Monster_1');
    expect(stats).toEqual({
      cloudinary: 1,
      manual: 0,
      wiki: 0,
      sinImagen: 0,
      subidas: 1,
      estado: 'ok',
    });
  });

  it('cae al icono si la figura da 404', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch([spriteDownloadUrl(figure(1))]);
    const { icons, stats } = await run(setup(store, fetchMock), {
      1: [figure(1), icon(1)],
    });

    expect(icons.get(1)).toBe(cdn('astralmeta/enemies/icon/Monster_1'));
    expect(store.upload).toHaveBeenCalledTimes(1);
    expect(stats.subidas).toBe(1);
  });

  it('cae al respaldo de la wiki si figura e icono dan 404', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch([
      spriteDownloadUrl(figure(1)),
      spriteDownloadUrl(icon(1)),
    ]);
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 1: [figure(1), icon(1)] },
      { fallback: { 1: WIKI } },
    );

    expect(icons.get(1)).toBe(WIKI);
    expect(store.upload).not.toHaveBeenCalled();
    expect(stats).toMatchObject({
      cloudinary: 0,
      wiki: 1,
      sinImagen: 0,
      estado: 'ok',
    });
  });

  it('devuelve null si no hay sprite en el repo ni respaldo', async () => {
    const fetchMock = fakeFetch([spriteDownloadUrl(figure(1))]);
    const { icons, stats } = await run(setup(fakeStore(), fetchMock), {
      1: [figure(1)],
    });

    expect(icons.get(1)).toBeNull();
    expect(stats.sinImagen).toBe(1);
  });

  it('un enemigo sin sprites (Monster_Unknown) usa el respaldo o null sin llamadas', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch();
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 1: [], 2: [] },
      { fallback: { 1: WIKI } },
    );

    expect(icons.get(1)).toBe(WIKI);
    expect(icons.get(2)).toBeNull();
    expect(stats).toMatchObject({ wiki: 1, sinImagen: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.listPublicIds).not.toHaveBeenCalled();
  });

  it('un archivo compartido por dos plantillas se descarga y sube una sola vez', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch();
    const shared = { kind: 'figure', file: 'Monster_5.png' } as const;
    const { icons } = await run(setup(store, fetchMock), {
      1: [shared],
      2: [shared],
    });

    expect(icons.get(1)).toBe(icons.get(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.upload).toHaveBeenCalledTimes(1);
  });

  it('un recurso ya listado en Cloudinary no se descarga ni se vuelve a subir', async () => {
    const store = fakeStore({ listed: ['astralmeta/enemies/Monster_1'] });
    const fetchMock = fakeFetch();
    const { icons, stats } = await run(setup(store, fetchMock), {
      1: [figure(1)],
    });

    expect(icons.get(1)).toBe(cdn('astralmeta/enemies/Monster_1'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
    expect(store.listPublicIds).toHaveBeenCalledTimes(1);
    expect(stats.subidas).toBe(0);
  });

  it('usa una imagen subida a mano a Cloudinary aunque el sprite no esté en el repo', async () => {
    const store = fakeStore({ listed: ['astralmeta/enemies/Monster_5012010'] });
    // Cualquier URL daría 404: el sprite no existe en el repo.
    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve(statusResponse(404)),
    );
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 5012010: [figure(5012010), icon(5012010)] },
      {
        stored: {
          5012010: 'https://static.wikia.nocookie.net/hsr/guardado.png',
        },
        fallback: { 5012010: WIKI },
      },
    );

    expect(icons.get(5012010)).toBe(
      store.deliveryUrl('astralmeta/enemies/Monster_5012010'),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
    expect(stats.subidas).toBe(0);
    expect(stats.cloudinary).toBe(1);
    expect(stats.estado).toBe('ok');
  });

  it('un icono guardado igual a la URL de entrega no hace ninguna llamada', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch();
    const stored = cdn('astralmeta/enemies/Monster_1');
    const { icons } = await run(
      setup(store, fetchMock),
      { 1: [figure(1), icon(1)] },
      { stored: { 1: stored } },
    );

    expect(icons.get(1)).toBe(stored);
    expect(store.listPublicIds).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
  });

  it('sin CLOUDINARY_URL (store null) no lanza, usa el respaldo y conserva un guardado de Cloudinary', async () => {
    const kept = cdn('astralmeta/enemies/Monster_2');
    const { icons, stats } = await run(
      setup(null),
      { 1: [figure(1)], 2: [figure(2)], 3: [] },
      { fallback: { 1: WIKI, 2: WIKI }, stored: { 2: kept } },
    );

    expect(icons.get(1)).toBe(WIKI);
    expect(icons.get(2)).toBe(kept);
    expect(icons.get(3)).toBeNull();
    expect(stats).toEqual({
      cloudinary: 1,
      manual: 0,
      wiki: 1,
      sinImagen: 1,
      subidas: 0,
      estado: 'sin configurar',
    });
  });

  it('un error de subida conserva el guardado, corta las llamadas pendientes y marca estado error', async () => {
    const store = fakeStore({
      upload: () =>
        Promise.reject(new EnemyImageStoreError('sin permiso', 401)),
    });
    const fetchMock = fakeFetch();
    const oldUrl = 'https://static.wikia.nocookie.net/viejo.png';
    // Con más enemigos que la concurrencia, los últimos ya no deben tocar la red.
    const sprites: Record<number, SpriteSource[]> = {};
    for (let id = 1; id <= 12; id++) sprites[id] = [figure(id)];
    const { icons, stats } = await run(setup(store, fetchMock), sprites, {
      stored: { 1: oldUrl },
      fallback: { 1: WIKI, 12: WIKI },
    });

    expect(icons.get(1)).toBe(oldUrl);
    expect(icons.get(12)).toBe(WIKI);
    expect(store.upload.mock.calls.length).toBeLessThanOrEqual(4);
    expect(fetchMock.mock.calls.length).toBeLessThan(12);
    expect(stats.estado).toBe('error');
    expect(stats.subidas).toBe(0);
  });

  it('un error al listar conserva lo guardado y no descarga ni sube nada', async () => {
    const store = fakeStore({
      list: () => Promise.reject(new EnemyImageStoreError('sin permiso', 403)),
    });
    const fetchMock = fakeFetch();
    const stored = 'https://static.wikia.nocookie.net/guardado.png';
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 1: [figure(1)], 2: [figure(2)] },
      { stored: { 1: stored }, fallback: { 2: WIKI } },
    );

    expect(icons.get(1)).toBe(stored);
    expect(icons.get(2)).toBe(WIKI);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
    expect(stats.estado).toBe('error');
  });

  it('reintenta ante 429 y luego sube el archivo', async () => {
    const store = fakeStore();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(statusResponse(429))
      .mockResolvedValueOnce(pngResponse());
    const { icons } = await run(setup(store, fetchMock), { 1: [figure(1)] });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(icons.get(1)).toBe(cdn('astralmeta/enemies/Monster_1'));
  });

  it('rechaza una respuesta que no es imagen y la trata como error del archivo', async () => {
    const store = fakeStore();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/html' }),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    });
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 1: [figure(1)] },
      { fallback: { 1: WIKI } },
    );

    expect(icons.get(1)).toBe(WIKI);
    expect(store.upload).not.toHaveBeenCalled();
    expect(stats.estado).toBe('error');
  });
});

describe('imágenes subidas a mano', () => {
  const MANUAL_ID = 'astralmeta/enemies/manual/5022020_xyz';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('una imagen manual gana sobre el sprite de GitHub y la wiki, sin descargar ni subir', async () => {
    const store = fakeStore({ manual: { 5022020: MANUAL_ID } });
    const fetchMock = fakeFetch();
    const { icons, stats } = await run(
      setup(store, fetchMock),
      { 5022020: [figure(5022020), icon(5022020)] },
      { fallback: { 5022020: WIKI } },
    );

    expect(icons.get(5022020)).toBe(cdn(MANUAL_ID));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
    expect(store.listPublicIds).not.toHaveBeenCalled();
    expect(stats.manual).toBe(1);
    expect(stats.cloudinary).toBe(1);
    expect(stats.estado).toBe('ok');
  });

  it('lista las manuales una vez por sync aunque no haya sprites pendientes', async () => {
    const store = fakeStore();
    const stored = cdn('astralmeta/enemies/Monster_1');
    await run(setup(store), { 1: [figure(1)] }, { stored: { 1: stored } });

    expect(store.listManual).toHaveBeenCalledTimes(1);
    expect(store.listManual).toHaveBeenCalledWith('astralmeta/enemies/manual');
    expect(store.listPublicIds).not.toHaveBeenCalled();
  });

  it('lista las manuales una vez aunque ningún enemigo tenga sprites', async () => {
    const store = fakeStore();
    await run(setup(store), { 1: [], 2: [] }, { fallback: { 1: WIKI } });

    expect(store.listManual).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['con código HTTP', () => new EnemyImageStoreError('x (HTTP 500)', 500)],
    ['con texto secreto', () => new Error('api_secret=shh')],
  ])(
    'si falla el listado manual (%s) sigue sin ellas, sin cortar ni filtrar secretos',
    async (_name, makeError) => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => {});
      const store = fakeStore({
        listManual: () => Promise.reject(makeError()),
      });
      const { icons, stats } = await run(
        setup(store),
        { 1: [figure(1)], 2: [] },
        { fallback: { 2: WIKI } },
      );

      expect(icons.get(1)).toBe(cdn('astralmeta/enemies/Monster_1'));
      expect(icons.get(2)).toBe(WIKI);
      expect(store.upload).toHaveBeenCalledTimes(1);
      expect(stats.estado).toBe('ok');
      expect(stats.manual).toBe(0);
      expect(warn).toHaveBeenCalled();
      expect(JSON.stringify(warn.mock.calls)).not.toContain('shh');
    },
  );
});

describe('resolveWorldImages', () => {
  const WORLD_WIKI = (n: number) =>
    `https://static.wikia.nocookie.net/hsr/images/5/50/Simulated_Universe_World_${n}.png/revision/latest?cb=2024`;
  const scaled = (n: number) =>
    `https://static.wikia.nocookie.net/hsr/images/5/50/Simulated_Universe_World_${n}.png/revision/latest/scale-to-width-down/256?cb=2024`;

  const runWorlds = (
    service: EnemyImagesService,
    worlds: number[],
    extra: {
      wiki?: number[];
      stored?: Record<number, string | null>;
    } = {},
  ) =>
    service.resolveWorldImages({
      worlds,
      wikiUrls: new Map((extra.wiki ?? []).map((n) => [n, WORLD_WIKI(n)])),
      storedIcons: new Map(
        worlds.map((n) => [n, extra.stored?.[n] ?? null] as const),
      ),
    });

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('usa la imagen que ya está en la carpeta (aunque tenga sufijo) sin descargar', async () => {
    const store = fakeStore({
      folder: [{ publicId: 'world-3_ab12', name: 'world-3_ab12' }],
    });
    const fetchMock = fakeFetch();

    const { icons, stats } = await runWorlds(setup(store, fetchMock), [3], {
      wiki: [3],
    });

    expect(icons.get(3)).toBe(cdn('world-3_ab12'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
    expect(store.listFolder).toHaveBeenCalledWith(
      'astralmeta/simulated-universe',
    );
    expect(stats).toEqual({
      cloudinary: 1,
      wiki: 0,
      sinImagen: 0,
      subidas: 0,
      estado: 'ok',
    });
  });

  it('descarga el mundo que falta y lo sube con el public_id de la carpeta', async () => {
    const store = fakeStore();
    const fetchMock = fakeFetch();

    const { icons, stats } = await runWorlds(setup(store, fetchMock), [4], {
      wiki: [4],
    });

    expect(fetchMock.mock.calls[0][0]).toBe(WORLD_WIKI(4));
    expect(store.upload).toHaveBeenCalledTimes(1);
    expect(store.upload.mock.calls[0][1]).toBe(
      'astralmeta/simulated-universe/world-4',
    );
    expect(icons.get(4)).toBe(cdn('astralmeta/simulated-universe/world-4'));
    expect(stats.subidas).toBe(1);
    expect(stats.cloudinary).toBe(1);
    expect(stats.estado).toBe('ok');
  });

  it('si la wiki bloquea la descarga (403) usa la URL de la wiki escalada', async () => {
    const store = fakeStore();
    const fetchMock = vi.fn(() => Promise.resolve(statusResponse(403)));

    const { icons, stats } = await runWorlds(setup(store, fetchMock), [5], {
      wiki: [5],
    });

    expect(icons.get(5)).toBe(scaled(5));
    expect(store.upload).not.toHaveBeenCalled();
    expect(stats).toEqual({
      cloudinary: 0,
      wiki: 1,
      sinImagen: 0,
      subidas: 0,
      estado: 'ok',
    });
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      expect.stringContaining('1 imágenes de mundos no se pudieron descargar'),
    );
  });

  it('sin URL de la wiki ni imagen guardada queda en null', async () => {
    const { icons, stats } = await runWorlds(setup(fakeStore()), [6]);

    expect(icons.get(6)).toBeNull();
    expect(stats.sinImagen).toBe(1);
  });

  it('sin Cloudinary usa la wiki y conserva una imagen de Cloudinary guardada', async () => {
    const stored = cdn('astralmeta/simulated-universe/world-1');
    const { icons, stats } = await runWorlds(setup(null), [1, 2], {
      wiki: [1, 2],
      stored: { 1: stored, 2: 'https://otro.example/viejo.png' },
    });

    expect(icons.get(1)).toBe(stored);
    expect(icons.get(2)).toBe(scaled(2));
    expect(stats.estado).toBe('sin configurar');
    expect(stats.cloudinary).toBe(1);
    expect(stats.wiki).toBe(1);
  });

  it('si falla el listado de la carpeta marca error y conserva lo guardado', async () => {
    const stored = cdn('astralmeta/simulated-universe/world-7');
    const store = fakeStore({
      listFolder: () =>
        Promise.reject(
          new EnemyImageStoreError('No se pudo listar una carpeta (HTTP 401)'),
        ),
    });
    const fetchMock = fakeFetch();

    const { icons, stats } = await runWorlds(setup(store, fetchMock), [7, 8], {
      wiki: [7, 8],
      stored: { 7: stored },
    });

    expect(icons.get(7)).toBe(stored);
    expect(icons.get(8)).toBe(scaled(8));
    expect(stats.estado).toBe('error');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.upload).not.toHaveBeenCalled();
  });
});
