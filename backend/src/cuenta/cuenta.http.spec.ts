import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { configurarApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { createValidationPipe } from '../common/validation.js';
import { EmailService } from '../email/email.service.js';
import { OAuthHttpClient } from '../oauth/oauth-http.client.js';
import {
  ProveedorFalso,
  RedisOAuthEnMemoria,
} from '../oauth/oauth.fake-spec.js';
import { RedisService } from '../redis/redis.service.js';
import {
  CodigosEnMemoria,
  copia,
  EmailFalso,
} from '../registro/en-memoria.fake-spec.js';
import { EmailCode } from '../users/email-code.entity.js';
import { PasswordService } from '../users/password.service.js';
import type { OAuthProvider, UserRole } from '../users/user.constants.js';
import { UsersModule } from '../users/users.module.js';
import { UsersService } from '../users/users.service.js';
import { UsuariosCuentaEnMemoria } from './cuenta.fake-spec.js';
import { CuentaModule } from './cuenta.module.js';

const SECRETO = 's'.repeat(32);
const CLAVE = 'Una-clave-larga-de-prueba1';
const NUEVA = 'Otra-clave-larga-de-prueba1';
const AHORA = new Date('2027-01-10T12:00:00.000Z');
const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;
const CONFIG = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secreto',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secreto',
  OAUTH_REDIRECT_BASE_URL: 'http://localhost:4000',
};
const CONTRASENA_INCORRECTA = {
  statusCode: 401,
  message: 'La contraseña es incorrecta.',
  error: 'Unauthorized',
};
const FALTA_CONTRASENA = {
  statusCode: 400,
  message: 'Ingresá tu contraseña actual.',
  error: 'Bad Request',
};
const ULTIMO_METODO = {
  statusCode: 409,
  message: 'No podés quitar tu único método de acceso.',
  error: 'Conflict',
};
const REAUTENTICACION_REQUERIDA = {
  message: 'Volvé a ingresar con Google o Discord para confirmar que sos vos.',
  codigo: 'reautenticacion_requerida',
};

let users: UsuariosCuentaEnMemoria;
let redis: RedisOAuthEnMemoria;
let codigos: CodigosEnMemoria;
let email: EmailFalso;
let proveedor: ProveedorFalso;
let app: INestApplication | undefined;

const hashOriginal = bcrypt.hash.bind(bcrypt);

async function crearApp() {
  const variables = {
    NODE_ENV: 'test',
    JWT_SECRET: SECRETO,
    WEB_PROXY_SECRET: '',
    ...CONFIG,
  };
  for (const [nombre, valor] of Object.entries(variables)) {
    vi.stubEnv(nombre, valor);
  }

  const modulo = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      AuthModule,
      CuentaModule,
    ],
    providers: [{ provide: APP_PIPE, useValue: createValidationPipe() }],
  })
    .overrideModule(UsersModule)
    .useModule({
      module: class UsuariosDePrueba {},
      providers: [{ provide: UsersService, useValue: users }, PasswordService],
      exports: [UsersService, PasswordService],
    })
    .overrideProvider(RedisService)
    .useValue(redis)
    .overrideProvider(getRepositoryToken(EmailCode))
    .useValue(codigos)
    .overrideProvider(EmailService)
    .useValue(email)
    .overrideProvider(OAuthHttpClient)
    .useValue(proveedor)
    .compile();

  app = modulo.createNestApplication({ logger: false });
  configurarApp(app);
  await app.init();
  return app.getHttpServer();
}

type Servidor = Awaited<ReturnType<typeof crearApp>>;

const setCookies = (respuesta: request.Response): string[] =>
  (respuesta.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
const par = (setCookie: string) => setCookie.split(';')[0];

const usuario = (correo: string) =>
  users.usuarios.find((u) => u.email === correo)!;

type OpcionesCuenta = {
  username?: string | null;
  role?: UserRole;
  conClave?: boolean;
  metodos?: OAuthProvider[];
};

/** Agrega una cuenta verificada con sus métodos y devuelve su id. */
async function agregarCuenta(
  correo: string,
  {
    username,
    role = 'user',
    conClave = true,
    metodos = [],
  }: OpcionesCuenta = {},
) {
  const id = randomUUID();
  users.usuarios.push({
    id,
    email: correo,
    password_hash: conClave ? await hashOriginal(CLAVE, 4) : null,
    username: username === undefined ? correo.split('@')[0] : username,
    email_verified_at: new Date('2026-12-01T00:00:00Z'),
    role,
    is_active: true,
    token_version: 1,
    username_changed_at: null,
    deletion_scheduled_at: null,
  });
  for (const provider of metodos) {
    users.identidades.push({
      user_id: id,
      provider,
      provider_user_id: `${provider}-${id}`,
      email: correo,
    });
  }
  return id;
}

const entrar = (
  servidor: Servidor,
  correo: string,
  password = CLAVE,
  recordar?: boolean,
) =>
  request(servidor)
    .post('/auth/login')
    .send({ email: correo, password, ...(recordar && { recordar }) });

async function sesion(servidor: Servidor, correo: string, recordar = false) {
  const respuesta = await entrar(servidor, correo, CLAVE, recordar);
  expect(respuesta.status).toBe(200);
  return par(setCookies(respuesta)[0]);
}

/** Identidad que devuelve el proveedor falso para la cuenta. */
function comoProveedor(id: string, provider: OAuthProvider = 'google') {
  const correo = users.usuarios.find((u) => u.id === id)!.email;
  proveedor.identidad =
    provider === 'google'
      ? { sub: `google-${id}`, email: correo, email_verified: true }
      : { id: `discord-${id}`, email: correo, verified: true };
}

/** Flujo OAuth completo (start + callback) con la cookie opcional. */
async function flujoOAuth(
  servidor: Servidor,
  provider: OAuthProvider,
  modo: string,
  cookie?: string,
) {
  const inicio = request(servidor).post(`/auth/oauth/${provider}/start`);
  if (cookie) inicio.set('Cookie', cookie);
  const respuesta = await inicio.send({ modo });
  expect(respuesta.status).toBe(200);
  const state = new URL(respuesta.body.url).searchParams.get('state');
  return request(servidor)
    .post(`/auth/oauth/${provider}/callback`)
    .send({ code: 'codigo', state, vinculo: respuesta.body.vinculo });
}

/** Sesión de una cuenta sin contraseña, abierta con su proveedor. */
async function sesionOAuth(
  servidor: Servidor,
  id: string,
  provider: OAuthProvider = 'google',
) {
  comoProveedor(id, provider);
  const respuesta = await flujoOAuth(servidor, provider, 'ingresar');
  expect(respuesta.body).toEqual({ resultado: 'sesion' });
  return par(setCookies(respuesta)[0]);
}

/** Confirma la identidad de esta sesión con la contraseña (B-004). */
const confirmar = (servidor: Servidor, cookie: string, password = CLAVE) =>
  request(servidor)
    .post('/account/confirm')
    .set('Cookie', cookie)
    .send({ password })
    .expect(204);

/** Confirma la identidad de esta sesión con su proveedor (B-004). */
async function confirmarConProveedor(
  servidor: Servidor,
  cookie: string,
  provider: OAuthProvider = 'google',
) {
  const respuesta = await flujoOAuth(servidor, provider, 'confirmar', cookie);
  expect(respuesta.body).toEqual({ resultado: 'confirmado' });
}

/** El `jti` de la cookie de sesión. */
const jtiDe = (cookie: string): string =>
  JSON.parse(
    Buffer.from(cookie.split('=')[1].split('.')[1], 'base64url').toString(),
  ).jti;

const me = (servidor: Servidor, cookie: string) =>
  request(servidor).get('/auth/me').set('Cookie', cookie);

const estado = () =>
  copia({
    usuarios: users.usuarios,
    identidades: users.identidades,
    codigos: codigos.filas,
    valores: [...redis.valores.entries()],
    contadores: [...redis.contadores.entries()],
    intentados: email.intentados,
  });

/** Deja correr los envíos en segundo plano. */
const enSegundoPlano = () => new Promise((r) => setImmediate(r));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AHORA);
  vi.spyOn(bcrypt, 'hash').mockImplementation(((clave: string) =>
    hashOriginal(clave, 4)) as never);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  users = new UsuariosCuentaEnMemoria();
  redis = new RedisOAuthEnMemoria();
  codigos = new CodigosEnMemoria();
  email = new EmailFalso();
  proveedor = new ProveedorFalso();
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('GET /account (R25)', () => {
  it('devuelve email, nombre, contraseña, métodos y fechas, sin caché', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google', 'discord'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');

    const respuesta = await request(servidor)
      .get('/account')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      email: 'ana@ejemplo.com',
      username: 'ana',
      tienePassword: true,
      metodos: ['discord', 'google'],
      usernameCambiableDesde: null,
      borradoProgramadoPara: null,
      identidadConfirmada: false,
    });
  });

  it('una cuenta solo con Google no tiene contraseña', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);

    const respuesta = await request(servidor)
      .get('/account')
      .set('Cookie', cookie);

    expect(respuesta.body).toMatchObject({
      tienePassword: false,
      metodos: ['google'],
    });
  });

  it('sin sesión responde 401 sin caché', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor).get('/account');

    expect(respuesta.status).toBe(401);
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });
});

describe('PATCH /account/username (R8-R10)', () => {
  const cambiar = (servidor: Servidor, cookie: string, username: unknown) =>
    request(servidor)
      .patch('/account/username')
      .set('Cookie', cookie)
      .send({ username });

  it('cambia el nombre normalizado, guarda la fecha y el anterior queda libre', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');

    const respuesta = await cambiar(servidor, cookie, '  Ana_Nueva ');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      email: 'ana@ejemplo.com',
      username: 'ana_nueva',
      tienePassword: true,
      metodos: [],
      usernameCambiableDesde: '2027-02-09T12:00:00.000Z',
      borradoProgramadoPara: null,
      identidadConfirmada: false,
    });
    expect(usuario('ana@ejemplo.com')).toMatchObject({
      username: 'ana_nueva',
      username_changed_at: AHORA,
      token_version: 1,
    });
    const libre = await request(servidor).get('/auth/username-available?u=ana');
    expect(libre.body).toEqual({ disponible: true });
    // La sesión sigue abierta.
    expect((await me(servidor, cookie)).body.username).toBe('ana_nueva');
  });

  it('antes de 30 días responde 400 con la fecha y no cambia nada (R10)', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    usuario('ana@ejemplo.com').username_changed_at = new Date(
      AHORA.getTime() - 9 * DIA_MS,
    );
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiar(servidor, cookie, 'ana_nueva');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message:
        'Podés volver a cambiar el nombre de usuario a partir del 31/01/2027.',
      error: 'Bad Request',
    });
    expect(estado()).toEqual(antes);
    const cuenta = await request(servidor)
      .get('/account')
      .set('Cookie', cookie);
    expect(cuenta.body.usernameCambiableDesde).toBe('2027-01-31T12:00:00.000Z');
  });

  it('a los 30 días justos lo permite', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    usuario('ana@ejemplo.com').username_changed_at = new Date(
      AHORA.getTime() - 30 * DIA_MS,
    );
    const cookie = await sesion(servidor, 'ana@ejemplo.com');

    const respuesta = await cambiar(servidor, cookie, 'ana_nueva');

    expect(respuesta.status).toBe(200);
    expect(usuario('ana@ejemplo.com').username).toBe('ana_nueva');
  });

  it.each([
    ['reservado', 'Admin', 'Ese nombre de usuario está reservado'],
    ['corto', 'ab', 'El nombre de usuario debe tener entre 3 y 20 caracteres'],
    [
      'con caracteres inválidos',
      'ana.b',
      'El nombre de usuario solo admite letras, números, _ y -',
    ],
  ])(
    'un nombre %s responde 400 sin cambiar nada (R8, R9)',
    async (_caso, nombre, mensaje) => {
      const servidor = await crearApp();
      await agregarCuenta('ana@ejemplo.com');
      const cookie = await sesion(servidor, 'ana@ejemplo.com');
      const antes = estado();

      const respuesta = await cambiar(servidor, cookie, nombre);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toEqual({
        statusCode: 400,
        message: mensaje,
        error: 'Bad Request',
      });
      expect(estado()).toEqual(antes);
    },
  );

  it('un nombre tomado responde 409 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    await agregarCuenta('beto@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiar(servidor, cookie, 'Beto');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      statusCode: 409,
      message: 'Ese nombre de usuario ya está en uso',
      error: 'Conflict',
    });
    expect(estado()).toEqual(antes);
  });

  it('el mismo nombre responde 400 y no gasta el cambio', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiar(servidor, cookie, ' ANA ');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toBe('Ese ya es tu nombre de usuario.');
    expect(estado()).toEqual(antes);
  });

  it('sin sesión responde 401', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .patch('/account/username')
      .send({ username: 'ana_nueva' });

    expect(respuesta.status).toBe(401);
  });
});

describe('PUT /account/password (R28)', () => {
  const cambiarClave = (
    servidor: Servidor,
    cookie: string,
    cuerpo: Record<string, unknown>,
  ) =>
    request(servidor)
      .put('/account/password')
      .set('Cookie', cookie)
      .send(cuerpo);

  it('con la actual cambia la contraseña, reemite esta sesión y cierra las demás', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const otra = await sesion(servidor, 'ana@ejemplo.com');
    vi.setSystemTime(new Date(AHORA.getTime() + HORA_MS));

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(204);
    expect(usuario('ana@ejemplo.com').token_version).toBe(2);
    const [emitida] = setCookies(respuesta);
    expect(setCookies(respuesta)).toHaveLength(1);
    expect(emitida).toMatch(/^access_token=[\w-]+\.[\w-]+\.[\w-]+;/);
    // Misma hora de vencimiento: quedaban 7 h de las 8.
    expect(emitida).toContain('Max-Age=25200;');
    expect(emitida).toContain('HttpOnly');
    expect(emitida).toContain('SameSite=Strict');
    expect((await me(servidor, par(emitida))).status).toBe(200);
    expect((await me(servidor, cookie)).status).toBe(401);
    expect((await me(servidor, otra)).status).toBe(401);
    expect((await entrar(servidor, 'ana@ejemplo.com', CLAVE)).status).toBe(401);
    expect((await entrar(servidor, 'ana@ejemplo.com', NUEVA)).status).toBe(200);

    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Tu contraseña de AstralMeta cambió',
      }),
    ]);
  });

  it('una sesión con "Recordarme" conserva su vencimiento de 30 días', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com', true);
    vi.setSystemTime(new Date(AHORA.getTime() + HORA_MS));

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(204);
    expect(setCookies(respuesta)[0]).toContain(
      `Max-Age=${30 * 24 * 3600 - 3600};`,
    );
  });

  it('responde 204 aunque el aviso no termine de enviarse', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    email.cuelga = true;

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(204);
    expect(email.intentados).toHaveLength(1);
  });

  it('con la actual incorrecta responde 401 y solo suma el intento', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: 'no-es-la-clave-correcta',
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toEqual(CONTRASENA_INCORRECTA);
    expect(setCookies(respuesta)).toEqual([]);
    const despues = estado();
    expect({ ...despues, contadores: [] }).toEqual({
      ...antes,
      contadores: [],
    });
    expect(despues.contadores).toEqual([
      ...antes.contadores,
      [`rl:cuenta:clave:${id}`, expect.objectContaining({ valor: 1 })],
    ]);
    expect((await me(servidor, cookie)).status).toBe(200);
  });

  it('a los 10 intentos fallidos por hora responde 429 aunque la clave sea correcta', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    for (let i = 0; i < 10; i += 1) {
      await cambiarClave(servidor, cookie, {
        actual: 'no-es-la-clave-correcta',
        nueva: NUEVA,
      }).expect(401);
    }
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message:
        'Demasiados intentos con la contraseña. Probá de nuevo más tarde.',
    });
    expect(Number(respuesta.headers['retry-after'])).toBe(3600);
    expect(estado()).toEqual(antes);
  });

  it('30 pedidos en paralelo comprueban como mucho 10 contraseñas (B-003)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const comparar = vi.spyOn(bcrypt, 'compare');

    const respuestas = await Promise.all(
      Array.from({ length: 30 }, () =>
        cambiarClave(servidor, cookie, {
          actual: 'no-es-la-clave-correcta',
          nueva: NUEVA,
        }),
      ),
    );

    expect(comparar.mock.calls.length).toBeLessThanOrEqual(10);
    expect(respuestas.filter((r) => r.status === 401)).toHaveLength(10);
    expect(respuestas.filter((r) => r.status === 429)).toHaveLength(20);
    expect(redis.contadores.get(`rl:cuenta:clave:${id}`)).toEqual(
      expect.objectContaining({ valor: 10 }),
    );
    expect(usuario('ana@ejemplo.com').token_version).toBe(1);
  });

  it('una contraseña correcta devuelve el intento y un fallo de bcrypt no cuenta como acierto (B-003)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const comparar = vi.spyOn(bcrypt, 'compare');
    comparar.mockRejectedValueOnce(new Error('bcrypt caído') as never);

    const caido = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });

    expect(caido.status).toBe(500);
    expect(redis.contadores.get(`rl:cuenta:clave:${id}`)).toEqual(
      expect.objectContaining({ valor: 1 }),
    );
    expect(usuario('ana@ejemplo.com').token_version).toBe(1);

    const bien = await cambiarClave(servidor, cookie, {
      actual: CLAVE,
      nueva: NUEVA,
    });
    expect(bien.status).toBe(204);
    expect(redis.contadores.get(`rl:cuenta:clave:${id}`)).toEqual(
      expect.objectContaining({ valor: 1 }),
    );
  });

  it('sin la actual responde 400 sin sumar intentos', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, { nueva: NUEVA });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(FALTA_CONTRASENA);
    expect(estado()).toEqual(antes);
  });

  it('una nueva demasiado corta responde 400 sin gastar el intento', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, {
      actual: 'incorrecta',
      nueva: 'corta',
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toBe(
      'La contraseña debe tener al menos 12 caracteres',
    );
    expect(estado()).toEqual(antes);
  });

  it('sin contraseña: pide un código, lo usa y la cuenta pasa a tener contraseña (R24, R28)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);

    const pedido = await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie);
    expect(pedido.status).toBe(202);
    expect(pedido.body).toEqual({ mensaje: 'Te enviamos un código' });
    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Tu código para cambiar la contraseña de AstralMeta',
      }),
    ]);

    const respuesta = await cambiarClave(servidor, cookie, {
      codigo: email.ultimoCodigo('ana@ejemplo.com'),
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(204);
    expect(usuario('ana@ejemplo.com').token_version).toBe(2);
    expect(codigos.filas).toEqual([]);
    const nueva = par(setCookies(respuesta)[0]);
    const cuenta = await request(servidor).get('/account').set('Cookie', nueva);
    expect(cuenta.body.tienePassword).toBe(true);
    expect((await me(servidor, cookie)).status).toBe(401);
    expect((await entrar(servidor, 'ana@ejemplo.com', NUEVA)).status).toBe(200);
  });

  it('sin contraseña y con un código incorrecto responde 400 y solo gasta el intento', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie)
      .expect(202);
    await enSegundoPlano();
    const correcto = email.ultimoCodigo('ana@ejemplo.com');
    const incorrecto = correcto === '000000' ? '111111' : '000000';
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, {
      codigo: incorrecto,
      nueva: NUEVA,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message: 'El código es incorrecto o venció. Pedí uno nuevo.',
      error: 'Bad Request',
    });
    const despues = estado();
    expect(despues.usuarios).toEqual(antes.usuarios);
    expect(despues.codigos).toEqual([{ ...antes.codigos[0], attempts: 1 }]);
    expect(despues.contadores).toEqual(antes.contadores);
    expect(setCookies(respuesta)).toEqual([]);
  });

  it('sin contraseña y sin código responde 400 sin cambiar nada', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    const antes = estado();

    const respuesta = await cambiarClave(servidor, cookie, { nueva: NUEVA });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message: 'Ingresá el código que te enviamos por email.',
      error: 'Bad Request',
    });
    expect(estado()).toEqual(antes);
  });

  it('pedir código con una cuenta que ya tiene contraseña responde 409 sin enviar', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      statusCode: 409,
      message: 'Tu cuenta ya tiene contraseña: cambiala con la actual.',
      error: 'Conflict',
    });
    await enSegundoPlano();
    expect(estado()).toEqual(antes);
  });

  it('un segundo código en el mismo minuto responde 429 con Retry-After (R4)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie)
      .expect(202);
    await enSegundoPlano();
    const antes = estado();

    const respuesta = await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: 'Esperá un momento antes de pedir otro código.',
    });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    await enSegundoPlano();
    expect(estado()).toEqual(antes);
  });

  it('si el envío del código falla, no devuelve el cupo (B-002)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    const contadores = copia([...redis.contadores.entries()]);
    email.falla = true;

    const respuesta = await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(202);
    await enSegundoPlano();
    expect([...redis.contadores.entries()]).not.toEqual(contadores);
    const otro = await request(servidor)
      .post('/account/password/codigo')
      .set('Cookie', cookie);
    expect(otro.status).toBe(429);
  });
});

describe('DELETE /account/identities/:provider y /account/password (R27, R37)', () => {
  it('quita Google si queda la contraseña', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      metodos: ['google', 'discord'],
    });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    const respuesta = await request(servidor)
      .delete('/account/identities/google')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(204);
    expect(users.identidades).toEqual([
      expect.objectContaining({ user_id: id, provider: 'discord' }),
    ]);
    expect(usuario('ana@ejemplo.com').token_version).toBe(1);
  });

  it('el único método responde 409 sin cambiar nada', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    await confirmarConProveedor(servidor, cookie);
    const antes = estado();

    const respuesta = await request(servidor)
      .delete('/account/identities/google')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual(ULTIMO_METODO);
    expect(estado()).toEqual(antes);
  });

  it('un método no vinculado responde 404 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);
    const antes = estado();

    const respuesta = await request(servidor)
      .delete('/account/identities/discord')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      statusCode: 404,
      message: 'No tenés vinculado Discord.',
      error: 'Not Found',
    });
    expect(estado()).toEqual(antes);
  });

  it('un proveedor desconocido responde 400', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    const respuesta = await request(servidor)
      .delete('/account/identities/github')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(400);
    expect(users.identidades).toHaveLength(1);
  });

  it('quita la contraseña si queda Google: el login con contraseña deja de servir', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    const respuesta = await request(servidor)
      .delete('/account/password')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(204);
    expect(usuario('ana@ejemplo.com').password_hash).toBeNull();
    expect((await entrar(servidor, 'ana@ejemplo.com')).status).toBe(401);
  });

  it('la contraseña como único método responde 409 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);
    const antes = estado();

    const respuesta = await request(servidor)
      .delete('/account/password')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual(ULTIMO_METODO);
    expect(estado()).toEqual(antes);
  });

  it('un admin no puede quitar su contraseña (R37)', async () => {
    const servidor = await crearApp();
    await agregarCuenta('admin@ejemplo.com', {
      role: 'admin',
      username: null,
      metodos: ['google'],
    });
    const cookie = await sesion(servidor, 'admin@ejemplo.com');
    const antes = estado();

    const respuesta = await request(servidor)
      .delete('/account/password')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      statusCode: 403,
      message: 'Las cuentas de administrador no pueden quitar su contraseña.',
      error: 'Forbidden',
    });
    expect(estado()).toEqual(antes);
  });

  it('sin contraseña responde 404 sin cambiar nada', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google', 'discord'],
    });
    const cookie = await sesionOAuth(servidor, id);
    await confirmarConProveedor(servidor, cookie);
    const antes = estado();

    const respuesta = await request(servidor)
      .delete('/account/password')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.message).toBe('Tu cuenta no tiene contraseña.');
    expect(estado()).toEqual(antes);
  });
});

describe('POST /account/delete (R29-R33)', () => {
  const borrar = (
    servidor: Servidor,
    cookie: string,
    cuerpo: Record<string, unknown>,
  ) =>
    request(servidor)
      .post('/account/delete')
      .set('Cookie', cookie)
      .send(cuerpo);

  it('con contraseña y nombre programa el borrado a 14 días, cierra las sesiones y avisa por email', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const otra = await sesion(servidor, 'ana@ejemplo.com');
    const identidades = copia(users.identidades);

    const respuesta = await borrar(servidor, cookie, {
      username: ' ANA ',
      password: CLAVE,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      borradoProgramadoPara: '2027-01-24T12:00:00.000Z',
    });
    const [borrada] = setCookies(respuesta);
    expect(setCookies(respuesta)).toHaveLength(1);
    expect(borrada).toMatch(/^access_token=;/);
    expect(borrada).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    expect(usuario('ana@ejemplo.com')).toMatchObject({
      deletion_scheduled_at: AHORA,
      token_version: 2,
    });
    expect(users.identidades).toEqual(identidades);
    expect((await me(servidor, cookie)).status).toBe(401);
    expect((await me(servidor, otra)).status).toBe(401);

    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Tu cuenta de AstralMeta se va a borrar',
      }),
    ]);
    expect(email.enviados[0].text).toContain('el 24/01/2027');
  });

  it('responde aunque el aviso no termine de enviarse', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    email.cuelga = true;

    const respuesta = await borrar(servidor, cookie, {
      username: 'ana',
      password: CLAVE,
    });

    expect(respuesta.status).toBe(200);
  });

  it('un nombre que no coincide responde 400 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, {
      username: 'otra',
      password: CLAVE,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message: 'El nombre de usuario no coincide.',
      error: 'Bad Request',
    });
    expect(setCookies(respuesta)).toEqual([]);
    expect(estado()).toEqual(antes);
  });

  it('una contraseña incorrecta responde 401 y solo suma el intento', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, {
      username: 'ana',
      password: 'no-es-la-clave-correcta',
    });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toEqual(CONTRASENA_INCORRECTA);
    expect(setCookies(respuesta)).toEqual([]);
    const despues = estado();
    expect({ ...despues, contadores: [] }).toEqual({
      ...antes,
      contadores: [],
    });
    expect(despues.contadores).toEqual([
      [`rl:cuenta:clave:${id}`, expect.objectContaining({ valor: 1 })],
    ]);
  });

  it('sin contraseña en el cuerpo responde 400 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, { username: 'ana' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(FALTA_CONTRASENA);
    expect(estado()).toEqual(antes);
  });

  it('un admin no se puede borrar desde la web (R33)', async () => {
    const servidor = await crearApp();
    await agregarCuenta('admin@ejemplo.com', {
      role: 'admin',
      username: 'jefa',
    });
    const cookie = await sesion(servidor, 'admin@ejemplo.com');
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, {
      username: 'jefa',
      password: CLAVE,
    });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      statusCode: 403,
      message: 'Las cuentas de administrador no se pueden borrar desde la web.',
      error: 'Forbidden',
    });
    expect(estado()).toEqual(antes);
    expect((await me(servidor, cookie)).status).toBe(200);
  });

  it('sin contraseña y sin volver a ingresar con el proveedor responde 403 sin cambiar nada', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, { username: 'ana' });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REAUTENTICACION_REQUERIDA);
    expect(estado()).toEqual(antes);
  });

  it('sin contraseña, tras confirmar con el proveedor, programa el borrado y gasta la confirmación (R29)', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['discord'],
    });
    const cookie = await sesionOAuth(servidor, id, 'discord');
    const confirmado = await flujoOAuth(
      servidor,
      'discord',
      'confirmar',
      cookie,
    );
    expect(confirmado.body).toEqual({ resultado: 'confirmado' });
    expect(redis.valores.has(`auth:reauth:${id}:${jtiDe(cookie)}`)).toBe(true);

    const respuesta = await borrar(servidor, cookie, { username: 'ana' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      borradoProgramadoPara: '2027-01-24T12:00:00.000Z',
    });
    expect(redis.valores.has(`auth:reauth:${id}:${jtiDe(cookie)}`)).toBe(false);
    expect(usuario('ana@ejemplo.com').deletion_scheduled_at).toEqual(AHORA);
  });

  it('un nombre equivocado no gasta la confirmación del proveedor', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    await flujoOAuth(servidor, 'google', 'confirmar', cookie);
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, { username: 'otra' });

    expect(respuesta.status).toBe(400);
    expect(estado()).toEqual(antes);
  });

  it('volver a pedirlo durante la gracia responde 409 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const primera = await sesion(servidor, 'ana@ejemplo.com');
    await borrar(servidor, primera, {
      username: 'ana',
      password: CLAVE,
    }).expect(200);
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await enSegundoPlano();
    const antes = estado();

    const respuesta = await borrar(servidor, cookie, {
      username: 'ana',
      password: CLAVE,
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.message).toBe(
      'Tu cuenta ya tiene el borrado programado.',
    );
    await enSegundoPlano();
    expect(estado()).toEqual(antes);
  });
});

describe('gracia del borrado (R30, R31)', () => {
  async function programada(servidor: Servidor, correo = 'ana@ejemplo.com') {
    const cookie = await sesion(servidor, correo);
    await request(servidor)
      .post('/account/delete')
      .set('Cookie', cookie)
      .send({ username: correo.split('@')[0], password: CLAVE })
      .expect(200);
  }

  it('el login sigue andando y, como /auth/me, informa la fecha; cancelar la limpia', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    await programada(servidor);
    vi.setSystemTime(new Date(AHORA.getTime() + 3 * DIA_MS));

    const login = await entrar(servidor, 'ana@ejemplo.com');

    expect(login.status).toBe(200);
    expect(login.body).toEqual({
      id,
      email: 'ana@ejemplo.com',
      role: 'user',
      username: 'ana',
      borradoProgramadoPara: '2027-01-24T12:00:00.000Z',
    });
    const cookie = par(setCookies(login)[0]);
    expect((await me(servidor, cookie)).body.borradoProgramadoPara).toBe(
      '2027-01-24T12:00:00.000Z',
    );
    const cuenta = await request(servidor)
      .get('/account')
      .set('Cookie', cookie);
    expect(cuenta.body.borradoProgramadoPara).toBe('2027-01-24T12:00:00.000Z');

    const cancelar = await request(servidor)
      .post('/account/delete/cancel')
      .set('Cookie', cookie);

    expect(cancelar.status).toBe(204);
    expect(usuario('ana@ejemplo.com').deletion_scheduled_at).toBeNull();
    expect((await me(servidor, cookie)).body.borradoProgramadoPara).toBeNull();
  });

  it('el ingreso con Google durante la gracia también informa la fecha', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    await programada(servidor);

    const cookie = await sesionOAuth(servidor, id);

    expect((await me(servidor, cookie)).body.borradoProgramadoPara).toBe(
      '2027-01-24T12:00:00.000Z',
    );
  });

  it('cancelar sin borrado programado responde 409 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await request(servidor)
      .post('/account/delete/cancel')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.message).toBe(
      'Tu cuenta no tiene un borrado programado.',
    );
    expect(estado()).toEqual(antes);
  });
});

describe('confirmación reciente de identidad (B-004)', () => {
  const REQUERIDA = {
    message: 'Confirmá que sos vos para hacer este cambio.',
    codigo: 'reautenticacion_requerida',
  };
  const clave = (id: string, cookie: string) =>
    `auth:reauth:${id}:${jtiDe(cookie)}`;
  const confirmarPedido = (
    servidor: Servidor,
    cookie: string,
    cuerpo: Record<string, unknown>,
  ) =>
    request(servidor)
      .post('/account/confirm')
      .set('Cookie', cookie)
      .send(cuerpo);
  const quitarGoogle = (servidor: Servidor, cookie: string) =>
    request(servidor)
      .delete('/account/identities/google')
      .set('Cookie', cookie);
  const quitarClave = (servidor: Servidor, cookie: string) =>
    request(servidor).delete('/account/password').set('Cookie', cookie);

  it('POST /account/confirm con la contraseña responde 204 y deja la marca 10 min para esta sesión', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');

    const respuesta = await confirmarPedido(servidor, cookie, {
      password: CLAVE,
    });

    expect(respuesta.status).toBe(204);
    expect(respuesta.text).toBe('');
    expect(redis.valores.get(clave(id, cookie))?.segundos).toBe(600);
    expect(redis.contadores.has(`rl:cuenta:clave:${id}`)).toBe(false);
    expect((await me(servidor, cookie)).status).toBe(200);
  });

  it('una contraseña incorrecta responde 401, suma el intento y no deja marca', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await confirmarPedido(servidor, cookie, {
      password: 'no-es-la-clave-correcta',
    });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toEqual(CONTRASENA_INCORRECTA);
    expect(redis.valores.has(clave(id, cookie))).toBe(false);
    expect(estado().valores).toEqual(antes.valores);
    expect(redis.contadores.get(`rl:cuenta:clave:${id}`)).toEqual(
      expect.objectContaining({ valor: 1 }),
    );
  });

  it('a los 10 intentos fallidos por hora responde 429 aunque la clave sea correcta', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    for (let i = 0; i < 10; i += 1) {
      await confirmarPedido(servidor, cookie, { password: 'mal' }).expect(401);
    }

    const respuesta = await confirmarPedido(servidor, cookie, {
      password: CLAVE,
    });

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message:
        'Demasiados intentos con la contraseña. Probá de nuevo más tarde.',
    });
    expect(redis.valores.has(clave(id, cookie))).toBe(false);
  });

  it('sin la contraseña en el cuerpo responde 400 sin marca', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');

    const respuesta = await confirmarPedido(servidor, cookie, {});

    expect(respuesta.status).toBe(400);
    expect(redis.valores.has(clave(id, cookie))).toBe(false);
    expect(redis.contadores.size).toBe(0);
  });

  it('una cuenta sin contraseña responde 400 y manda a confirmar con el proveedor', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const cookie = await sesionOAuth(servidor, id);
    const antes = estado();

    const respuesta = await confirmarPedido(servidor, cookie, {
      password: CLAVE,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message: 'Tu cuenta no tiene contraseña: confirmá con Google o Discord.',
      error: 'Bad Request',
    });
    expect(estado()).toEqual(antes);
  });

  it('sin sesión responde 401', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/account/confirm')
      .send({ password: CLAVE });

    expect(respuesta.status).toBe(401);
  });

  it('GET /account informa identidadConfirmada solo para la sesión que confirmó', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const otra = await sesion(servidor, 'ana@ejemplo.com');
    const ver = async (c: string) =>
      (await request(servidor).get('/account').set('Cookie', c)).body
        .identidadConfirmada;
    expect(await ver(cookie)).toBe(false);

    await confirmar(servidor, cookie);

    expect(await ver(cookie)).toBe(true);
    expect(await ver(otra)).toBe(false);
  });

  it('la marca vence a los 10 minutos', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);
    // El doble de Redis no vence solo: lo vencemos a mano.
    redis.valores.delete(clave(id, cookie));
    const antes = estado();

    const respuesta = await quitarGoogle(servidor, cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REQUERIDA);
    expect(estado()).toEqual(antes);
  });

  it('quitar un método sin marca responde 403 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await quitarGoogle(servidor, cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REQUERIDA);
    expect(estado()).toEqual(antes);
    await enSegundoPlano();
    expect(email.intentados).toEqual([]);
  });

  it('quitar la contraseña sin marca responde 403 sin cambiar nada', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const respuesta = await quitarClave(servidor, cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REQUERIDA);
    expect(estado()).toEqual(antes);
  });

  it('la confirmación de una sesión no le sirve a otra sesión de la misma cuenta', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const dueña = await sesion(servidor, 'ana@ejemplo.com');
    const robada = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, dueña);
    const antes = estado();

    const respuesta = await quitarGoogle(servidor, robada);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REQUERIDA);
    expect(estado()).toEqual(antes);
  });

  it('quitar un método con marca responde 204, no gasta la marca y avisa por email sin ids del proveedor', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      metodos: ['google', 'discord'],
    });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    const respuesta = await quitarGoogle(servidor, cookie);

    expect(respuesta.status).toBe(204);
    expect(redis.valores.has(clave(id, cookie))).toBe(true);
    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Quitaste Google de tu cuenta de AstralMeta',
      }),
    ]);
    expect(JSON.stringify(email.enviados)).not.toContain(`google-${id}`);
    // Sigue valiendo para el siguiente cambio.
    await quitarClave(servidor, cookie).expect(204);
  });

  it('quitar la contraseña con marca avisa por email', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    await quitarClave(servidor, cookie).expect(204);

    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Quitaste la contraseña de tu cuenta de AstralMeta',
      }),
    ]);
  });

  it('el aviso que no sale no deshace el cambio', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com', { metodos: ['google'] });
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);
    email.falla = true;

    await quitarGoogle(servidor, cookie).expect(204);

    await enSegundoPlano();
    expect(users.identidades).toEqual([]);
  });

  it('vincular sin marca responde 403 sin escribir; con marca inicia el flujo', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    const antes = estado();

    const sinMarca = await request(servidor)
      .post('/auth/oauth/google/start')
      .set('Cookie', cookie)
      .send({ modo: 'vincular' });

    expect(sinMarca.status).toBe(403);
    expect(sinMarca.body).toEqual(REQUERIDA);
    expect(estado()).toEqual(antes);

    await confirmar(servidor, cookie);
    const conMarca = await request(servidor)
      .post('/auth/oauth/google/start')
      .set('Cookie', cookie)
      .send({ modo: 'vincular' });
    expect(conMarca.status).toBe(200);
  });

  it('vincular con marca avisa por email, sin ids del proveedor', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);
    comoProveedor(id);

    const respuesta = await flujoOAuth(servidor, 'google', 'vincular', cookie);

    expect(respuesta.body).toEqual({ resultado: 'vinculado' });
    await enSegundoPlano();
    expect(email.enviados).toEqual([
      expect.objectContaining({
        to: 'ana@ejemplo.com',
        subject: 'Vinculaste Google a tu cuenta de AstralMeta',
      }),
    ]);
    expect(JSON.stringify(email.enviados)).not.toContain(`google-${id}`);
  });

  it('borrar una cuenta con contraseña sigue pidiendo la contraseña, no la marca', async () => {
    const servidor = await crearApp();
    await agregarCuenta('ana@ejemplo.com');
    const cookie = await sesion(servidor, 'ana@ejemplo.com');
    await confirmar(servidor, cookie);

    const respuesta = await request(servidor)
      .post('/account/delete')
      .set('Cookie', cookie)
      .send({ username: 'ana' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(FALTA_CONTRASENA);
  });

  it('borrar una cuenta sin contraseña con la marca de otra sesión responde 403', async () => {
    const servidor = await crearApp();
    const id = await agregarCuenta('ana@ejemplo.com', {
      conClave: false,
      metodos: ['google'],
    });
    const dueña = await sesionOAuth(servidor, id);
    const robada = await sesionOAuth(servidor, id);
    await confirmarConProveedor(servidor, dueña);
    const antes = estado();

    const respuesta = await request(servidor)
      .post('/account/delete')
      .set('Cookie', robada)
      .send({ username: 'ana' });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(REAUTENTICACION_REQUERIDA);
    expect(estado()).toEqual(antes);
  });
});
