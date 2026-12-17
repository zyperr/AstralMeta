import { DIMBREATH_BASE_URL, DimbreathService } from './dimbreath.service.js';

describe('DimbreathService', () => {
  let service: DimbreathService;

  beforeEach(() => {
    service = new DimbreathService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('devuelve el JSON y arma la URL de ExcelOutput', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve([{ SkillID: 1 }]),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await service.fetchExcel<{ SkillID: number }[]>('X.json');

    expect(result).toEqual([{ SkillID: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith(`${DIMBREATH_BASE_URL}/ExcelOutput/X.json`);
  });

  it('devuelve null si la respuesta no es ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 404, json: vi.fn() }),
    );
    expect(await service.fetchExcel('X.json')).toBeNull();
  });

  it('devuelve null sin lanzar si fetch rechaza', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    await expect(service.fetchExcel('X.json')).resolves.toBeNull();
  });

  it('fetchText devuelve el texto y arma la URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve('{"1":"hola"}'),
    });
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
      vi.fn().mockResolvedValue({ ok: false, status: 500, text: vi.fn() }),
    );
    expect(await service.fetchText('X.json')).toBeNull();
  });

  it('fetchText devuelve null sin lanzar si fetch rechaza', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
    await expect(service.fetchText('X.json')).resolves.toBeNull();
  });
});
