import { DIMBREATH_BASE_URL, DimbreathService } from './dimbreath.service.js';

const respuesta =
  (cuerpo: string, status = 200) =>
  () =>
    Promise.resolve(new Response(cuerpo, { status }));

describe('DimbreathService', () => {
  let service: DimbreathService;
  let ttlOriginal: string | undefined;

  beforeEach(() => {
    // Caché desactivada: los tests no tocan el disco.
    ttlOriginal = process.env.DIMBREATH_CACHE_TTL_MINUTES;
    process.env.DIMBREATH_CACHE_TTL_MINUTES = '0';
    service = new DimbreathService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    if (ttlOriginal === undefined)
      delete process.env.DIMBREATH_CACHE_TTL_MINUTES;
    else process.env.DIMBREATH_CACHE_TTL_MINUTES = ttlOriginal;
  });

  it('devuelve el JSON y arma la URL de ExcelOutput', async () => {
    const fetchMock = vi.fn().mockImplementation(respuesta('[{"SkillID":1}]'));
    vi.stubGlobal('fetch', fetchMock);

    const result = await service.fetchExcel<{ SkillID: number }[]>('X.json');

    expect(result).toEqual([{ SkillID: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith(
      `${DIMBREATH_BASE_URL}/ExcelOutput/X.json`,
    );
  });

  it('devuelve null si la respuesta no es ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(respuesta('no existe', 404)),
    );
    expect(await service.fetchExcel('X.json')).toBeNull();
  });

  it('devuelve null si el contenido no es JSON válido', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(respuesta('<html>')));
    expect(await service.fetchExcel('X.json')).toBeNull();
  });

  it('devuelve null sin lanzar si fetch rechaza', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    const resultado = service.fetchExcel('X.json');
    await vi.runAllTimersAsync();
    await expect(resultado).resolves.toBeNull();
  });

  it('fetchText devuelve el texto y arma la URL', async () => {
    const fetchMock = vi.fn().mockImplementation(respuesta('{"1":"hola"}'));
    vi.stubGlobal('fetch', fetchMock);

    const result = await service.fetchText('TextMap/TextMapES.json');

    expect(result).toBe('{"1":"hola"}');
    expect(fetchMock).toHaveBeenCalledWith(
      `${DIMBREATH_BASE_URL}/TextMap/TextMapES.json`,
    );
  });

  it('fetchText devuelve null si la respuesta no es ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(respuesta('no existe', 404)),
    );
    expect(await service.fetchText('X.json')).toBeNull();
  });

  it('fetchText devuelve null tras agotar los reintentos ante un 429', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(respuesta('límite', 429));
    vi.stubGlobal('fetch', fetchMock);

    const resultado = service.fetchText('X.json');
    await vi.runAllTimersAsync();

    await expect(resultado).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('fetchText devuelve null sin lanzar si fetch rechaza', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    const resultado = service.fetchText('X.json');
    await vi.runAllTimersAsync();
    await expect(resultado).resolves.toBeNull();
  });
});
