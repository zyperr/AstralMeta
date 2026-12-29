import { createHmac, randomUUID } from 'node:crypto';
import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { SessionTokenService } from './session-token.service.js';

const SECRETO = 'a'.repeat(32);
const SUB = randomUUID();

function crearServicio(secreto: string | undefined = SECRETO) {
  const config = {
    get: vi.fn((key: string) => (key === 'JWT_SECRET' ? secreto : undefined)),
  } as unknown as ConfigService;
  return new SessionTokenService(new JwtService(), config);
}

const codificar = (valor: unknown) =>
  Buffer.from(JSON.stringify(valor)).toString('base64url');

function firmarAMano(
  cambios: Record<string, unknown> = {},
  { alg = 'HS256', secreto = SECRETO } = {},
) {
  const ahora = Math.floor(Date.now() / 1000);
  const payload = {
    sub: SUB,
    ver: 1,
    jti: randomUUID(),
    iss: 'astralmeta-api',
    aud: 'astralmeta-web',
    iat: ahora,
    exp: ahora + 60,
    ...cambios,
  };
  const datos = `${codificar({ alg, typ: 'JWT' })}.${codificar(payload)}`;
  if (alg === 'none') return `${datos}.`;
  const hash = alg === 'HS512' ? 'sha512' : 'sha256';
  return `${datos}.${createHmac(hash, secreto).update(datos).digest('base64url')}`;
}

const leer = (token: string) =>
  token
    .split('.')
    .slice(0, 2)
    .map((parte) => JSON.parse(Buffer.from(parte, 'base64url').toString()));

describe('SessionTokenService', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('firma un HS256 de 8 horas sin rol ni email', async () => {
    const [header, payload] = leer(await crearServicio().firmar(SUB, 3));

    expect(header.alg).toBe('HS256');
    expect(Object.keys(payload).sort()).toEqual([
      'aud',
      'exp',
      'iat',
      'iss',
      'jti',
      'sub',
      'ver',
    ]);
    expect(payload).toMatchObject({
      sub: SUB,
      ver: 3,
      iss: 'astralmeta-api',
      aud: 'astralmeta-web',
    });
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });

  it('firma con la duración pedida (Recordarme, R20)', async () => {
    const [, payload] = leer(
      await crearServicio().firmar(SUB, 3, 30 * 24 * 60 * 60),
    );

    expect(payload.exp - payload.iat).toBe(30 * 24 * 60 * 60);
  });

  it('verifica lo que firma y cada token tiene su jti', async () => {
    const servicio = crearServicio();
    const primero = await servicio.verificar(await servicio.firmar(SUB, 2));
    const segundo = await servicio.verificar(await servicio.firmar(SUB, 2));

    expect(primero).toEqual({
      sub: SUB,
      ver: 2,
      jti: expect.any(String),
      exp: expect.any(Number),
    });
    expect(primero.jti).not.toBe(segundo.jti);
  });

  it('acepta un token armado a mano con la forma correcta', async () => {
    await expect(
      crearServicio().verificar(firmarAMano()),
    ).resolves.toMatchObject({ sub: SUB, ver: 1 });
  });

  it.each([
    ['vencido', firmarAMano({ exp: Math.floor(Date.now() / 1000) - 1 })],
    ['con alg none', firmarAMano({}, { alg: 'none' })],
    ['firmado con HS512', firmarAMano({}, { alg: 'HS512' })],
    ['con otra firma', firmarAMano({}, { secreto: 'b'.repeat(32) })],
    ['de otro emisor', firmarAMano({ iss: 'otro' })],
    ['para otra audiencia', firmarAMano({ aud: 'otra' })],
    ['sin exp', firmarAMano({ exp: undefined })],
    ['con exp decimal', firmarAMano({ exp: Date.now() / 1000 + 60.5 })],
    ['sin sub', firmarAMano({ sub: undefined })],
    ['con sub que no es UUID', firmarAMano({ sub: '1' })],
    ['con sub en un arreglo', firmarAMano({ sub: [SUB] })],
    ['sin jti', firmarAMano({ jti: undefined })],
    ['con jti que no es UUID', firmarAMano({ jti: 'abc' })],
    ['sin ver', firmarAMano({ ver: undefined })],
    ['con ver en texto', firmarAMano({ ver: '1' })],
    ['con ver 0', firmarAMano({ ver: 0 })],
    ['con ver decimal', firmarAMano({ ver: 1.5 })],
    ['con ver fuera de rango', firmarAMano({ ver: 2 ** 53 })],
    ['que no es un JWT', 'no-es-un-token'],
  ])('rechaza con 401 un token %s', async (_caso, token) => {
    await expect(crearServicio().verificar(token)).rejects.toThrow(
      new UnauthorizedException('Sesión inválida o expirada'),
    );
  });

  it.each([
    ['ausente', undefined],
    ['vacío', ''],
    ['de 31 caracteres', 'a'.repeat(31)],
    ['de 31 más espacios', `  ${'a'.repeat(31)}  `],
  ])('con el secreto %s responde 503 al firmar y verificar', async (_c, v) => {
    const servicio = new SessionTokenService(new JwtService(), {
      get: () => v,
    } as unknown as ConfigService);

    await expect(servicio.firmar(SUB, 1)).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(servicio.verificar(firmarAMano())).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(() => servicio.comprobarConfiguracion()).toThrow(
      ServiceUnavailableException,
    );
  });

  it('acepta un secreto de 32 caracteres y le quita los espacios', async () => {
    const servicio = crearServicio(`  ${SECRETO}\n`);

    await expect(servicio.verificar(firmarAMano())).resolves.toMatchObject({
      sub: SUB,
    });
    expect(() => servicio.comprobarConfiguracion()).not.toThrow();
  });

  it('avisa al arrancar sin mostrar el secreto', () => {
    crearServicio('secreto-corto').onModuleInit();

    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0])).toContain('JWT_SECRET');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secreto-corto');
  });

  it('no avisa con un secreto válido', () => {
    crearServicio().onModuleInit();

    expect(warn).not.toHaveBeenCalled();
  });
});
