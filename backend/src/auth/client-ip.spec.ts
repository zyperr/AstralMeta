import { obtenerIpCliente } from './client-ip.js';

function peticion(
  headers: Record<string, string | string[] | undefined>,
  remoteAddress: string | undefined = '10.0.0.1',
) {
  return {
    headers,
    ip: '6.6.6.6',
    socket: { remoteAddress },
  };
}

const confiable = {
  'x-web-proxy-secret': 'secreto-proxy',
  'x-client-ip': '203.0.113.7',
};

describe('obtenerIpCliente', () => {
  it('usa x-client-ip cuando el secreto coincide', () => {
    expect(obtenerIpCliente(peticion(confiable), 'secreto-proxy')).toBe(
      '203.0.113.7',
    );
  });

  it('ignora espacios externos del secreto y de la IP', () => {
    const request = peticion({ ...confiable, 'x-client-ip': ' 203.0.113.7 ' });

    expect(obtenerIpCliente(request, 'secreto-proxy \n')).toBe('203.0.113.7');
  });

  it.each(['otro', 'secreto-proxX', '', undefined])(
    'ignora x-client-ip con un secreto incorrecto (%j)',
    (secreto) => {
      const request = peticion({
        ...confiable,
        'x-web-proxy-secret': secreto,
      });

      expect(obtenerIpCliente(request, 'secreto-proxy')).toBe('10.0.0.1');
    },
  );

  it.each([undefined, '', '   '])(
    'no confía nunca sin secreto configurado (%j)',
    (configurado) => {
      const request = peticion({
        ...confiable,
        'x-web-proxy-secret': configurado ?? '',
      });

      expect(obtenerIpCliente(request, configurado)).toBe('10.0.0.1');
    },
  );

  it.each(['x-web-proxy-secret', 'x-client-ip'] as const)(
    'no acepta el header %s repetido',
    (nombre) => {
      const request = peticion({
        ...confiable,
        [nombre]: [confiable[nombre], confiable[nombre]],
      });

      expect(obtenerIpCliente(request, 'secreto-proxy')).toBe('10.0.0.1');
    },
  );

  it.each(['no-es-ip', '', '203.0.113.7, 10.0.0.9', undefined])(
    'usa la IP de la conexión si la informada no es válida (%j)',
    (valor) => {
      const request = peticion({ ...confiable, 'x-client-ip': valor });

      expect(obtenerIpCliente(request, 'secreto-proxy')).toBe('10.0.0.1');
    },
  );

  it('nunca usa x-forwarded-for ni request.ip', () => {
    const request = peticion({ 'x-forwarded-for': '198.51.100.1' });

    expect(obtenerIpCliente(request, 'secreto-proxy')).toBe('10.0.0.1');
  });

  it.each([
    ['::ffff:192.0.2.1', '192.0.2.1'],
    ['::FFFF:192.0.2.1', '192.0.2.1'],
    ['::FFFF:C000:0201', '::ffff:c000:0201'],
    ['2001:DB8::A', '2001:db8::a'],
  ])('normaliza %s', (entrada, esperada) => {
    expect(obtenerIpCliente(peticion({}, entrada), undefined)).toBe(esperada);
    expect(
      obtenerIpCliente(
        peticion({ ...confiable, 'x-client-ip': entrada }),
        'secreto-proxy',
      ),
    ).toBe(esperada);
  });

  it("devuelve 'desconocida' sin dirección de conexión", () => {
    const request = { headers: {}, socket: {} };

    expect(obtenerIpCliente(request, 'secreto-proxy')).toBe('desconocida');
  });
});
