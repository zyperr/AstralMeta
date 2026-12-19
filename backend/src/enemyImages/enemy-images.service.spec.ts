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
  } = {},
) {
  const store = {
    listPublicIds: vi.fn(
      options.list ?? (() => Promise.resolve(new Set(options.listed ?? []))),
    ),
    upload: vi.fn(options.upload ?? (() => Promise.resolve())),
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
        stored: { 5012010: 'https://static.wikia.nocookie.net/hsr/guardado.png' },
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
