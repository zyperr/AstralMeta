import { leerIdentidad, PROVEEDORES } from './proveedores.js';

describe('proveedores', () => {
  it('piden solo los scopes mínimos (R12)', () => {
    expect(PROVEEDORES.google.scope).toBe('openid email');
    expect(PROVEEDORES.discord.scope).toBe('identify email');
  });

  it('Google: usa sub y normaliza el email; email_verified booleano o "true" (R13)', () => {
    for (const email_verified of [true, 'true']) {
      expect(
        leerIdentidad('google', {
          sub: '123',
          email: ' Ana@Ejemplo.COM ',
          email_verified,
          name: 'Ana',
          picture: 'https://foto',
        }),
      ).toEqual({ id: '123', email: 'ana@ejemplo.com', verificado: true });
    }
  });

  it.each([false, 'false', 'TRUE', 1, undefined, null])(
    'Google: email_verified %s no cuenta como verificado',
    (email_verified) => {
      expect(
        leerIdentidad('google', { sub: '1', email: 'a@b.com', email_verified }),
      ).toEqual({ id: '1', email: 'a@b.com', verificado: false });
    },
  );

  it('Discord: usa id y verified; sin email no está verificado', () => {
    expect(
      leerIdentidad('discord', {
        id: '80351110224678912',
        email: 'Ana@Ejemplo.com',
        verified: true,
        username: 'ana',
      }),
    ).toEqual({
      id: '80351110224678912',
      email: 'ana@ejemplo.com',
      verificado: true,
    });
    expect(
      leerIdentidad('discord', { id: '1', email: null, verified: true }),
    ).toEqual({ id: '1', email: null, verificado: false });
    expect(
      leerIdentidad('discord', { id: '1', email: 'a@b.com', verified: 'true' }),
    ).toEqual({ id: '1', email: 'a@b.com', verificado: false });
  });

  it('un email con formato inválido no cuenta como verificado', () => {
    expect(
      leerIdentidad('google', {
        sub: '1',
        email: 'no-es-email',
        email_verified: true,
      }),
    ).toEqual({ id: '1', email: null, verificado: false });
  });

  it.each([
    ['google', null],
    ['google', 'texto'],
    ['google', { email: 'a@b.com', email_verified: true }],
    ['google', { sub: '', email: 'a@b.com', email_verified: true }],
    ['google', { sub: 5, email: 'a@b.com', email_verified: true }],
    ['google', { sub: 'x'.repeat(256), email: 'a@b.com' }],
    ['discord', { id: 123, email: 'a@b.com', verified: true }],
    ['discord', { sub: '1', email: 'a@b.com', verified: true }],
  ] as const)('%s con una identidad malformada devuelve null', (p, datos) => {
    expect(leerIdentidad(p, datos)).toBeNull();
  });
});
