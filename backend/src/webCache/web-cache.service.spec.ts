import type { ConfigService } from '@nestjs/config';
import { WebCacheService } from './web-cache.service.js';

function crearServicio(env: Record<string, string | undefined>) {
  const config = {
    get: vi.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  return new WebCacheService(config);
}

describe('WebCacheService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('invalida la caché y devuelve true', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const service = crearServicio({ REVALIDATE_SECRET: 'secreto' });

    const result = await service.revalidate(['characters', 'search-index']);

    expect(result).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:4000/api/revalidate');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'x-revalidate-secret': 'secreto' });
    expect(JSON.parse(init.body as string)).toEqual({
      tags: ['characters', 'search-index'],
    });
  });

  it('normaliza la barra final de WEB_URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const service = crearServicio({
      WEB_URL: 'https://astralmeta.example/',
      REVALIDATE_SECRET: 'secreto',
    });

    await service.revalidate(['light-cones']);

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://astralmeta.example/api/revalidate',
    );
  });

  it('devuelve false sin lanzar si la web está caída', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    const service = crearServicio({ REVALIDATE_SECRET: 'secreto' });

    await expect(service.revalidate(['characters'])).resolves.toBe(false);
  });

  it.each([401, 500])('devuelve false si la web responde %i', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status }));
    const service = crearServicio({ REVALIDATE_SECRET: 'secreto' });

    await expect(service.revalidate(['characters'])).resolves.toBe(false);
  });

  it('devuelve false y no llama a fetch si falta REVALIDATE_SECRET', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const service = crearServicio({});

    await expect(service.revalidate(['characters'])).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
