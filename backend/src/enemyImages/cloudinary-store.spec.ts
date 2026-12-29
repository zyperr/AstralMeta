import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 as cloudinary, type UploadApiOptions } from 'cloudinary';
import {
  assetFolderOf,
  createCloudinaryStore,
  EnemyImageStoreError,
  httpCodeOf,
} from './cloudinary-store.js';

describe('httpCodeOf', () => {
  it('lee http_code directo', () => {
    expect(httpCodeOf({ http_code: 404 })).toBe(404);
  });

  it('lee error.http_code (formato de rechazo del SDK)', () => {
    expect(httpCodeOf({ error: { http_code: 401, message: 'x' } })).toBe(401);
  });

  it('devuelve undefined si no hay código numérico', () => {
    expect(httpCodeOf({})).toBeUndefined();
    expect(httpCodeOf({ http_code: '401' })).toBeUndefined();
    expect(httpCodeOf({ error: { http_code: '401' } })).toBeUndefined();
    expect(httpCodeOf({ error: 'x' })).toBeUndefined();
    expect(httpCodeOf(null)).toBeUndefined();
    expect(httpCodeOf(undefined)).toBeUndefined();
    expect(httpCodeOf('401')).toBeUndefined();
  });
});

describe('assetFolderOf', () => {
  it('devuelve el directorio del public_id', () => {
    expect(assetFolderOf('astralmeta/enemies/Monster_1')).toBe(
      'astralmeta/enemies',
    );
    expect(assetFolderOf('astralmeta/enemies/icon/Monster_1')).toBe(
      'astralmeta/enemies/icon',
    );
  });

  it('devuelve undefined si el public_id no tiene carpeta', () => {
    expect(assetFolderOf('suelto')).toBeUndefined();
  });
});

describe('almacén de Cloudinary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.CLOUDINARY_URL;
  });

  function createStore() {
    process.env.CLOUDINARY_URL = 'cloudinary://111:secreto@demo';
    const store = createCloudinaryStore();
    if (!store) throw new Error('el almacén debería existir');
    return store;
  }

  it('upload deja el public_id igual y agrega asset_folder', async () => {
    // Se capturan las opciones con un tipo propio: el overload de upload()
    // que infiere TypeScript es el del callback, no el de las opciones.
    const opciones: UploadApiOptions[] = [];
    const upload = vi
      .spyOn(cloudinary.uploader, 'upload')
      .mockImplementation(((_file: string, options: UploadApiOptions) => {
        opciones.push(options);
        return Promise.resolve({});
      }) as never);
    const store = createStore();

    await store.upload(
      Buffer.from([1, 2, 3]),
      'astralmeta/enemies/icon/Monster_1',
    );
    await store.upload(Buffer.from([1, 2, 3]), 'suelto');

    expect(upload).toHaveBeenCalledTimes(2);
    const first = opciones[0];
    expect(first.public_id).toBe('astralmeta/enemies/icon/Monster_1');
    expect(first.asset_folder).toBe('astralmeta/enemies/icon');
    const second = opciones[1];
    expect(second.public_id).toBe('suelto');
    expect(second).not.toHaveProperty('asset_folder');
  });

  it('listManual lee todas las páginas y saca el id del nombre o del public_id', async () => {
    const folder = 'astralmeta/enemies/manual';
    const listing = vi
      .spyOn(cloudinary.api, 'resources_by_asset_folder')
      .mockResolvedValueOnce({
        resources: [
          {
            display_name: '5022020',
            public_id: 'astralmeta/enemies/manual/5022020_ab',
          },
          { public_id: '5022030_k9' },
        ],
        next_cursor: 'cursor-2',
      } as never)
      .mockResolvedValueOnce({
        resources: [{ display_name: 'portada', public_id: 'portada' }],
      } as never);
    const store = createStore();

    const found = await store.listManual(folder);

    expect(found).toEqual(
      new Map([
        [5022020, 'astralmeta/enemies/manual/5022020_ab'],
        [5022030, '5022030_k9'],
      ]),
    );
    expect(listing).toHaveBeenCalledTimes(2);
    expect(listing.mock.calls[0][0]).toBe(folder);
    expect(listing.mock.calls[1][0]).toBe(folder);
    expect(listing.mock.calls[0][1]).not.toHaveProperty('next_cursor');
    expect(listing.mock.calls[1][1]).toMatchObject({ next_cursor: 'cursor-2' });
  });

  it('listFolder lee todas las páginas y usa display_name o el último segmento', async () => {
    const folder = 'astralmeta/simulated-universe';
    const listing = vi
      .spyOn(cloudinary.api, 'resources_by_asset_folder')
      .mockResolvedValueOnce({
        resources: [
          { display_name: 'world-3', public_id: 'world-3_ab12' },
          { public_id: 'astralmeta/simulated-universe/world-4' },
        ],
        next_cursor: 'cursor-2',
      } as never)
      .mockResolvedValueOnce({
        resources: [{ display_name: 'world-5', public_id: 'world-5' }],
      } as never);
    const store = createStore();

    const found = await store.listFolder(folder);

    expect(found).toEqual([
      { publicId: 'world-3_ab12', name: 'world-3' },
      { publicId: 'astralmeta/simulated-universe/world-4', name: 'world-4' },
      { publicId: 'world-5', name: 'world-5' },
    ]);
    expect(listing).toHaveBeenCalledTimes(2);
    expect(listing.mock.calls[0][0]).toBe(folder);
    expect(listing.mock.calls[0][1]).not.toHaveProperty('next_cursor');
    expect(listing.mock.calls[1][1]).toMatchObject({ next_cursor: 'cursor-2' });
  });

  it('listFolder con 401 falla sin el mensaje del SDK', async () => {
    vi.spyOn(cloudinary.api, 'resources_by_asset_folder').mockRejectedValue({
      error: { http_code: 401, message: 'unknown api_key 111' },
    });
    const store = createStore();

    const error = await store.listFolder('x').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EnemyImageStoreError);
    const storeError = error as EnemyImageStoreError;
    expect(storeError.httpCode).toBe(401);
    expect(storeError.message).toContain('No se pudo listar una carpeta');
    expect(storeError.message).not.toContain('unknown api_key');
    expect(storeError.message).not.toContain('secreto');
  });

  it('listManual con 401 falla sin el mensaje del SDK', async () => {
    vi.spyOn(cloudinary.api, 'resources_by_asset_folder').mockRejectedValue({
      request_options: {},
      query_params: {},
      error: { http_code: 401, message: 'unknown api_key 111' },
    });
    const store = createStore();

    const error = await store.listManual('x').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EnemyImageStoreError);
    const storeError = error as EnemyImageStoreError;
    expect(storeError.httpCode).toBe(401);
    expect(storeError.message).toContain('HTTP 401');
    expect(storeError.message).not.toContain('unknown api_key');
    expect(storeError.message).not.toContain('111');
    expect(storeError.message).not.toContain('secreto');
  });
});

describe('errores del almacén', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.CLOUDINARY_URL;
  });

  function storeWithApiError(error: unknown) {
    process.env.CLOUDINARY_URL = 'cloudinary://111:secreto@demo';
    vi.spyOn(cloudinary.api, 'resources').mockRejectedValue(error);
    const store = createCloudinaryStore();
    if (!store) throw new Error('el almacén debería existir');
    return store;
  }

  it('un 401 se reporta con el código y la pista de credenciales, sin el mensaje del SDK', async () => {
    const store = storeWithApiError({
      request_options: {},
      query_params: {},
      error: { http_code: 401, message: 'unknown api_key 111' },
    });
    const error = await store.listPublicIds('p').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EnemyImageStoreError);
    const storeError = error as EnemyImageStoreError;
    expect(storeError.httpCode).toBe(401);
    expect(storeError.message).toContain('HTTP 401');
    expect(storeError.message).toContain('CLOUDINARY_URL');
    expect(storeError.message).not.toContain('unknown api_key');
    expect(storeError.message).not.toContain('111');
    expect(storeError.message).not.toContain('secreto');
  });

  it('sin código HTTP se reporta como error de conexión', async () => {
    const store = storeWithApiError(new Error('getaddrinfo ENOTFOUND'));
    const error = (await store
      .listPublicIds('p')
      .catch((e: unknown) => e)) as EnemyImageStoreError;

    expect(error.httpCode).toBeUndefined();
    expect(error.message).toContain('error de conexión');
    expect(error.message).not.toContain('ENOTFOUND');
  });
});
