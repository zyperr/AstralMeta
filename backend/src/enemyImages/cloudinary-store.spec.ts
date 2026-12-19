import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 as cloudinary } from 'cloudinary';
import {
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
