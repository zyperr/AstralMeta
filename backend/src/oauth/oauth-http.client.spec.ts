import { ErrorProveedor, OAuthHttpClient } from './oauth-http.client.js';

const fetchFalso =
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const TOKEN = 'token-secreto';

beforeEach(() => {
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function capturar(promesa: Promise<unknown>): Promise<ErrorProveedor> {
  try {
    await promesa;
  } catch (error) {
    return error as ErrorProveedor;
  }
  throw new Error('Se esperaba un error');
}

describe('OAuthHttpClient', () => {
  it('envía el formulario codificado, sin redirecciones y con 10 s de límite', async () => {
    fetchFalso.mockResolvedValue(Response.json({ access_token: 'a' }));
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    const cuerpo = await new OAuthHttpClient().enviarFormulario(
      'https://proveedor.test/token',
      { code: 'a b&c', code_verifier: 'v' },
    );

    expect(cuerpo).toEqual({ access_token: 'a' });
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe('https://proveedor.test/token');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('code=a+b%26c&code_verifier=v');
    expect(new Headers(init.headers).get('content-type')).toBe(
      'application/x-www-form-urlencoded',
    );
    expect(init.redirect).toBe('error');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(10_000);
  });

  it('lee la identidad con el token como Bearer', async () => {
    fetchFalso.mockResolvedValue(Response.json({ sub: '1' }));

    const cuerpo = await new OAuthHttpClient().leerJson(
      'https://proveedor.test/yo',
      TOKEN,
    );

    expect(cuerpo).toEqual({ sub: '1' });
    const [, init] = fetchFalso.mock.calls[0];
    expect(init.method).toBe('GET');
    expect(new Headers(init.headers).get('authorization')).toBe(
      `Bearer ${TOKEN}`,
    );
    expect(init.body).toBeUndefined();
  });

  it('una respuesta no 2xx es un ErrorProveedor con el estado y sin el cuerpo', async () => {
    fetchFalso.mockResolvedValue(
      Response.json({ error: 'invalid_grant', token: TOKEN }, { status: 400 }),
    );

    const error = await capturar(
      new OAuthHttpClient().leerJson('https://proveedor.test/yo', TOKEN),
    );

    expect(error).toBeInstanceOf(ErrorProveedor);
    expect(error.status).toBe(400);
    expect(JSON.stringify({ ...error, mensaje: error.message })).not.toContain(
      TOKEN,
    );
  });

  it('un fallo de red o un cuerpo que no es JSON es un ErrorProveedor sin la causa', async () => {
    fetchFalso.mockRejectedValueOnce(new Error(`fallo con ${TOKEN}`));
    fetchFalso.mockResolvedValueOnce(new Response('<html>', { status: 200 }));
    const cliente = new OAuthHttpClient();

    const red = await capturar(cliente.leerJson('https://p.test', TOKEN));
    const html = await capturar(cliente.leerJson('https://p.test', TOKEN));

    expect(red).toBeInstanceOf(ErrorProveedor);
    expect(red.status).toBeUndefined();
    expect(red.cause).toBeUndefined();
    expect(red.message).not.toContain(TOKEN);
    expect(html).toBeInstanceOf(ErrorProveedor);
    expect(html.status).toBe(200);
  });
});
