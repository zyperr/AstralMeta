import { FANDOM_API_URL, FandomWikiService } from './fandom-wiki.service.js';

const okResponse = (body: unknown) => ({
  ok: true,
  status: 200,
  json: () => Promise.resolve(body),
});

describe('FandomWikiService', () => {
  let service: FandomWikiService;

  beforeEach(() => {
    service = new FandomWikiService();
    service.batchPauseMs = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.FANDOM_API_URL;
  });

  it('categoryMembers sigue cmcontinue y manda User-Agent y formato', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        okResponse({
          continue: { cmcontinue: 'page|X' },
          query: { categorymembers: [{ title: 'A' }, { title: 'B' }] },
        }),
      )
      .mockResolvedValueOnce(okResponse({ query: { categorymembers: [{ title: 'C' }] } }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await service.categoryMembers('Domains')).toEqual(['A', 'B', 'C']);

    const first = new URL(fetchMock.mock.calls[0][0] as string);
    expect(first.origin + first.pathname).toBe(FANDOM_API_URL);
    expect(first.searchParams.get('cmtitle')).toBe('Category:Domains');
    expect(first.searchParams.get('format')).toBe('json');
    expect(first.searchParams.get('formatversion')).toBe('2');
    expect(fetchMock.mock.calls[0][1].headers['User-Agent']).toBe('AstralMeta-sync/1.0');
    const second = new URL(fetchMock.mock.calls[1][0] as string);
    expect(second.searchParams.get('cmcontinue')).toBe('page|X');
  });

  it('pageContents parte en lotes de 50 y devuelve título -> wikitexto', async () => {
    const titles = Array.from({ length: 120 }, (_, i) => `P${i}`);
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const requested = (new URL(url).searchParams.get('titles') ?? '').split('|');
      return Promise.resolve(
        okResponse({
          query: {
            pages: requested.map((title) => ({
              title,
              revisions: [{ slots: { main: { content: `texto ${title}` } } }],
            })),
          },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await service.pageContents(titles);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result?.size).toBe(120);
    expect(result?.get('P7')).toBe('texto P7');
  });

  it('pageContents devuelve null si falla un lote', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okResponse({ query: { pages: [] } }))
      .mockResolvedValueOnce({ ok: false, status: 503, json: vi.fn() });
    vi.stubGlobal('fetch', fetchMock);
    expect(await service.pageContents(Array.from({ length: 60 }, (_, i) => `P${i}`))).toBeNull();
  });

  it('imageUrls empareja por el título normalizado de la página', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        okResponse({
          query: {
            normalized: [{ from: 'File:Enemy_Vagrant.png', to: 'File:Enemy Vagrant.png' }],
            pages: [
              { title: 'File:Enemy Vagrant.png', imageinfo: [{ url: 'https://x.test/v.png' }] },
              { title: 'File:Falta.png', missing: true },
            ],
          },
        }),
      ),
    );
    const result = await service.imageUrls(['Enemy_Vagrant.png', 'Falta.png']);
    expect([...(result ?? [])]).toEqual([['Enemy Vagrant.png', 'https://x.test/v.png']]);
  });

  it('devuelve null sin lanzar si fetch rechaza, hay error de API o respuesta no ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    await expect(service.categoryMembers('Domains')).resolves.toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse({ error: { info: 'mal' } })));
    await expect(service.imageUrls(['A.png'])).resolves.toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429, json: vi.fn() }));
    await expect(service.categoryMembers('Enemies')).resolves.toBeNull();
  });

  it('usa FANDOM_API_URL del entorno si está definida', async () => {
    process.env.FANDOM_API_URL = 'http://127.0.0.1:9/api.php';
    const fetchMock = vi.fn().mockResolvedValue(okResponse({ query: { categorymembers: [] } }));
    vi.stubGlobal('fetch', fetchMock);
    await service.categoryMembers('Domains');
    expect((fetchMock.mock.calls[0][0] as string).startsWith('http://127.0.0.1:9/api.php?')).toBe(true);
  });
});
