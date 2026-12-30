import { createHash, randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { onTestFinished } from 'vitest';
import { configurarApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { createValidationPipe } from '../common/validation.js';
import { EmailService } from '../email/email.service.js';
import { RedisService } from '../redis/redis.service.js';
import {
  CodigosEnMemoria,
  copia,
  EmailFalso,
} from '../registro/en-memoria.fake-spec.js';
import { EmailCode } from '../users/email-code.entity.js';
import { PasswordService } from '../users/password.service.js';
import type { UserRole } from '../users/user.constants.js';
import { UsersModule } from '../users/users.module.js';
import { UsersService } from '../users/users.service.js';
import { ErrorProveedor, OAuthHttpClient } from './oauth-http.client.js';
import { OAuthModule } from './oauth.module.js';
import { ReautenticacionService } from './reautenticacion.service.js';
import {
  ProveedorFalso,
  RedisOAuthEnMemoria,
  TOKEN_PROVEEDOR,
  UsuariosOAuthEnMemoria,
} from './oauth.fake-spec.js';

const SECRETO = 's'.repeat(32);
const CLAVE = 'Una-clave-larga-de-prueba1';
const CODIGO_PROVEEDOR = 'codigo-de-autorizacion-secreto';
const BASE = 'http://localhost:4000';
const CONFIG = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secreto',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secreto',
  OAUTH_REDIRECT_BASE_URL: `${BASE}/`,
};
const OAUTH_INVALIDO = {
  message: 'El ingreso con el proveedor venció o no es válido. Probá de nuevo.',
  codigo: 'oauth_invalido',
};
const ADMIN_SIN_OAUTH = {
  message: 'Las cuentas de administrador ingresan solo con email y contraseña.',
  codigo: 'admin_sin_oauth',
};
const GOOGLE_SIN_VERIFICAR = {
  message:
    'Tu email no está verificado en Google. Verificalo ahí y probá de nuevo.',
  codigo: 'email_no_verificado_proveedor',
};
const IDENTIDAD_GOOGLE = {
  sub: 'google-123',
  email: 'Nuevo@Ejemplo.com',
  email_verified: true,
};
const IDENTIDAD_DISCORD = {
  id: '80351110224678912',
  email: 'nuevo@ejemplo.com',
  verified: true,
  username: 'no-se-guarda',
  avatar: 'tampoco',
};

let users: UsuariosOAuthEnMemoria;
let redis: RedisOAuthEnMemoria;
let proveedor: ProveedorFalso;
let app: INestApplication | undefined;

const hashOriginal = bcrypt.hash.bind(bcrypt);

async function crearApp(env: Record<string, string> = {}) {
  const variables = {
    NODE_ENV: 'test',
    JWT_SECRET: SECRETO,
    WEB_PROXY_SECRET: '',
    ...CONFIG,
    ...env,
  };
  for (const [nombre, valor] of Object.entries(variables)) {
    vi.stubEnv(nombre, valor);
  }

  const modulo = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      AuthModule,
      OAuthModule,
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
    .useValue(new CodigosEnMemoria())
    .overrideProvider(EmailService)
    .useValue(new EmailFalso())
    .overrideProvider(OAuthHttpClient)
    .useValue(proveedor)
    .compile();

  app = modulo.createNestApplication({ logger: false });
  configurarApp(app);
  await app.init();
  return app.getHttpServer();
}

type Servidor = Awaited<ReturnType<typeof crearApp>>;

const iniciar = (
  servidor: Servidor,
  provider = 'google',
  modo: unknown = 'ingresar',
  cookie?: string,
) => {
  const pedido = request(servidor).post(`/auth/oauth/${provider}/start`);
  if (cookie) pedido.set('Cookie', cookie);
  return pedido.send({ modo });
};

const volver = (
  servidor: Servidor,
  provider: string,
  cuerpo: Record<string, unknown>,
) => request(servidor).post(`/auth/oauth/${provider}/callback`).send(cuerpo);

const completar = (servidor: Servidor, pendiente: unknown, username: unknown) =>
  request(servidor).post('/auth/oauth/complete').send({ pendiente, username });

/** Inicia el flujo y devuelve lo que el navegador recibiría del proveedor. */
async function empezar(
  servidor: Servidor,
  provider = 'google',
  modo = 'ingresar',
  cookie?: string,
) {
  const respuesta = await iniciar(servidor, provider, modo, cookie);
  expect(respuesta.status).toBe(200);
  const url = new URL(respuesta.body.url);
  return {
    url,
    state: url.searchParams.get('state')!,
    vinculo: respuesta.body.vinculo as string,
  };
}

/** Flujo completo hasta la respuesta del callback. */
async function flujo(
  servidor: Servidor,
  provider = 'google',
  modo = 'ingresar',
  cookie?: string,
) {
  const { state, vinculo } = await empezar(servidor, provider, modo, cookie);
  return volver(servidor, provider, {
    code: CODIGO_PROVEEDOR,
    state,
    vinculo,
  });
}

/** Cuenta con contraseña; devuelve su cookie de sesión. */
async function cuentaConSesion(
  servidor: Servidor,
  email = 'ana@ejemplo.com',
  role: UserRole = 'user',
) {
  users.usuarios.push({
    id: randomUUID(),
    email,
    password_hash: await hashOriginal(CLAVE, 4),
    username: role === 'admin' ? null : email.split('@')[0],
    email_verified_at: new Date(),
    role,
    is_active: true,
    token_version: 1,
  });
  const login = await request(servidor)
    .post('/auth/login')
    .send({ email, password: CLAVE })
    .expect(200);
  const cookie = (login.headers['set-cookie'] as unknown as string[])[0];
  return cookie.split(';')[0];
}

/** Claims de la cookie de sesión (el token no se verifica: es de este test). */
const claimsDe = (cookie: string) =>
  JSON.parse(
    Buffer.from(cookie.split('=')[1].split('.')[1], 'base64url').toString(),
  ) as { sub: string; jti: string; ver: number };

/** Deja la confirmación reciente de identidad de esa sesión (B-004). */
async function marcar(cookie: string) {
  const { sub, jti } = claimsDe(cookie);
  await app!.get(ReautenticacionService).marcar(sub, jti, 'password');
}

const usuario = (email: string) =>
  users.usuarios.find((u) => u.email === email)!;

/** Cuenta registrada con email que todavía no ingresó el código (R1). */
function cuentaPendiente(email = 'nuevo@ejemplo.com') {
  const pendiente = {
    id: randomUUID(),
    email,
    password_hash: '$2b$04$hashpendiente',
    username: 'pendiente_1',
    email_verified_at: null,
    role: 'user' as const,
    is_active: true,
    token_version: 1,
  };
  users.usuarios.push(pendiente);
  return pendiente;
}

const estado = () =>
  copia({
    usuarios: users.usuarios,
    identidades: users.identidades,
    valores: [...redis.valores.entries()],
    contadores: [...redis.contadores.entries()],
  });

const claveEstado = (state: string) => `auth:oauth:state:${state}`;
const clavePendiente = (pendiente: string) =>
  `auth:oauth:pendiente:${pendiente}`;

const cookies = (respuesta: request.Response): string[] =>
  (respuesta.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

beforeEach(() => {
  vi.spyOn(bcrypt, 'hash').mockImplementation(((clave: string) =>
    hashOriginal(clave, 4)) as never);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  users = new UsuariosOAuthEnMemoria();
  redis = new RedisOAuthEnMemoria();
  proveedor = new ProveedorFalso();
  proveedor.identidad = { ...IDENTIDAD_GOOGLE };
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /auth/oauth/:provider/start', () => {
  it('Google: URL con openid email, state y PKCE S256; guarda el state 10 min sin el vínculo en claro (R12, R15)', async () => {
    const servidor = await crearApp();

    const respuesta = await iniciar(servidor, 'google');

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body).sort()).toEqual(['url', 'vinculo']);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(respuesta.headers['cache-control']).toBe('no-store');
    const url = new URL(respuesta.body.url);
    expect(`${url.origin}${url.pathname}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    const state = url.searchParams.get('state')!;
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'google-id',
      redirect_uri: `${BASE}/api/auth/oauth/google/callback`,
      scope: 'openid email',
      state,
      code_challenge: expect.any(String),
      code_challenge_method: 'S256',
    });
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(respuesta.body.vinculo).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const guardado = redis.valores.get(claveEstado(state))!;
    expect(guardado.segundos).toBe(600);
    const datos = JSON.parse(guardado.valor);
    expect(datos).toEqual({
      provider: 'google',
      modo: 'ingresar',
      verifier: expect.stringMatching(/^[A-Za-z0-9_-]{43,128}$/),
      vinculoHash: createHash('sha256')
        .update(respuesta.body.vinculo)
        .digest('hex'),
    });
    expect(guardado.valor).not.toContain(respuesta.body.vinculo);
    expect(url.searchParams.get('code_challenge')).toBe(
      createHash('sha256').update(datos.verifier).digest('base64url'),
    );
  });

  it('Discord: autorización con identify email (R12)', async () => {
    const servidor = await crearApp();

    const { url } = await empezar(servidor, 'discord');

    expect(`${url.origin}${url.pathname}`).toBe(
      'https://discord.com/oauth2/authorize',
    );
    expect(url.searchParams.get('scope')).toBe('identify email');
    expect(url.searchParams.get('client_id')).toBe('discord-id');
    expect(url.searchParams.get('redirect_uri')).toBe(
      `${BASE}/api/auth/oauth/discord/callback`,
    );
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });

  it.each([
    ['google', 'Google', { GOOGLE_CLIENT_SECRET: '' }],
    ['google', 'Google', { GOOGLE_CLIENT_ID: ' ' }],
    ['discord', 'Discord', { DISCORD_CLIENT_SECRET: '' }],
    ['discord', 'Discord', { OAUTH_REDIRECT_BASE_URL: '' }],
    ['google', 'Google', { OAUTH_REDIRECT_BASE_URL: 'no es una url' }],
  ])(
    'sin configuración de %s responde 503 sin escribir',
    async (provider, nombre, env) => {
      const servidor = await crearApp(env);

      const respuesta = await iniciar(servidor, provider);

      expect(respuesta.status).toBe(503);
      expect(respuesta.body).toEqual({
        message: `El ingreso con ${nombre} no está disponible.`,
        codigo: 'proveedor_no_disponible',
      });
      expect(redis.valores.size).toBe(0);
      expect(redis.contadores.size).toBe(0);
    },
  );

  it.each([
    ['un proveedor desconocido', 'github', { modo: 'ingresar' }],
    ['un modo desconocido', 'google', { modo: 'otro' }],
    ['sin modo', 'google', {}],
    ['un campo de más', 'google', { modo: 'ingresar', user_id: 'x' }],
  ])('responde 400 con %s sin escribir', async (_caso, provider, cuerpo) => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post(`/auth/oauth/${provider}/start`)
      .send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(redis.valores.size).toBe(0);
    expect(redis.contadores.size).toBe(0);
  });

  it('vincular sin confirmación reciente de esta sesión responde 403 sin escribir (B-004)', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    const antes = estado();

    const respuesta = await iniciar(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      message: 'Confirmá que sos vos para hacer este cambio.',
      codigo: 'reautenticacion_requerida',
    });
    expect(estado()).toEqual(antes);
  });

  it('vincular sin sesión responde 401 sin escribir', async () => {
    const servidor = await crearApp();

    const respuesta = await iniciar(servidor, 'google', 'vincular');

    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toEqual({
      statusCode: 401,
      message: 'No autenticado',
      error: 'Unauthorized',
    });
    expect(redis.valores.size).toBe(0);
    expect(redis.contadores.size).toBe(0);
  });

  it('vincular con una sesión inválida responde 401', async () => {
    const servidor = await crearApp();

    const respuesta = await iniciar(
      servidor,
      'google',
      'vincular',
      'access_token=no.es.valido',
    );

    expect(respuesta.status).toBe(401);
    expect(redis.valores.size).toBe(0);
  });

  it('vincular con sesión de admin responde 403 sin escribir (R37)', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(
      servidor,
      'admin@ejemplo.com',
      'admin',
    );

    const respuesta = await iniciar(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(ADMIN_SIN_OAUTH);
    expect(redis.valores.size).toBe(0);
  });

  it('vincular con sesión guarda el id de la cuenta en el state', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);

    const { state } = await empezar(servidor, 'google', 'vincular', cookie);

    expect(redis.leer(claveEstado(state))).toEqual(
      expect.objectContaining({
        modo: 'vincular',
        userId: usuario('ana@ejemplo.com').id,
        tokenVersion: 1,
        jti: claimsDe(cookie).jti,
      }),
    );
  });

  it('responde 429 con Retry-After al pasar 20 inicios por minuto desde una IP', async () => {
    const servidor = await crearApp();
    for (let i = 0; i < 20; i += 1) await empezar(servidor);
    const antes = estado();

    const respuesta = await iniciar(servidor);

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: 'Demasiados intentos. Probá de nuevo en unos segundos.',
    });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(respuesta.headers['retry-after'])).toBeLessThanOrEqual(60);
    expect(estado()).toEqual(antes);
  });

  it('sin Redis responde 503', async () => {
    const servidor = await crearApp();
    redis.caido = true;

    const respuesta = await iniciar(servidor);

    expect(respuesta.status).toBe(503);
    expect(redis.valores.size).toBe(0);
  });
});

describe('POST /auth/oauth/:provider/callback: ingresar', () => {
  it('sin cuenta: elige usuario, sin cookie; cambia el código con PKCE y no guarda tokens (R15, R17, R18)', async () => {
    const servidor = await crearApp();
    const { state, vinculo } = await empezar(servidor);
    const { verifier } = redis.leer(claveEstado(state)) as { verifier: string };

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      resultado: 'elegir_usuario',
      pendiente: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(proveedor.formularios).toEqual([
      {
        url: 'https://oauth2.googleapis.com/token',
        campos: {
          grant_type: 'authorization_code',
          code: CODIGO_PROVEEDOR,
          redirect_uri: `${BASE}/api/auth/oauth/google/callback`,
          client_id: 'google-id',
          client_secret: 'google-secreto',
          code_verifier: verifier,
        },
      },
    ]);
    expect(proveedor.lecturas).toEqual([
      {
        url: 'https://openidconnect.googleapis.com/v1/userinfo',
        token: TOKEN_PROVEEDOR,
      },
    ]);
    // El state es de un solo uso.
    expect(redis.valores.has(claveEstado(state))).toBe(false);
    const pendiente = redis.valores.get(
      clavePendiente(respuesta.body.pendiente),
    )!;
    expect(pendiente.segundos).toBe(900);
    expect(JSON.parse(pendiente.valor)).toEqual({
      provider: 'google',
      providerUserId: 'google-123',
      email: 'nuevo@ejemplo.com',
      vence: expect.any(Number),
    });
    expect(users.usuarios).toEqual([]);
    expect(users.identidades).toEqual([]);
    // R18: ningún token ni el código quedan en Redis.
    const todo = JSON.stringify([...redis.valores.values()]);
    for (const secreto of [
      TOKEN_PROVEEDOR,
      'refresh-secreto',
      'id-token-secreto',
      CODIGO_PROVEEDOR,
    ]) {
      expect(todo).not.toContain(secreto);
    }
  });

  it('el state sirve una sola vez (R15)', async () => {
    const servidor = await crearApp();
    const { state, vinculo } = await empezar(servidor);
    const cuerpo = { code: CODIGO_PROVEEDOR, state, vinculo };
    await volver(servidor, 'google', cuerpo).expect(200);
    const antes = estado();

    const respuesta = await volver(servidor, 'google', cuerpo);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(proveedor.formularios).toHaveLength(1);
    expect(estado()).toEqual(antes);
  });

  it('con otro vínculo responde 400, no llama al proveedor y gasta el state', async () => {
    const servidor = await crearApp();
    const { state, vinculo } = await empezar(servidor);

    const ajeno = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo: 'A'.repeat(43),
    });
    const propio = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(ajeno.status).toBe(400);
    expect(ajeno.body).toEqual(OAUTH_INVALIDO);
    expect(propio.status).toBe(400);
    expect(propio.body).toEqual(OAUTH_INVALIDO);
    expect(proveedor.formularios).toEqual([]);
    expect(redis.valores.size).toBe(0);
  });

  it('un state de Google no sirve en el callback de Discord', async () => {
    const servidor = await crearApp();
    const { state, vinculo } = await empezar(servidor, 'google');

    const respuesta = await volver(servidor, 'discord', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(proveedor.formularios).toEqual([]);
  });

  it.each([
    ['un state desconocido', { state: 'B'.repeat(43) }],
    ['un state con caracteres raros', { state: 'a:b*c' }],
  ])('con %s responde 400 sin escribir', async (_caso, cambio) => {
    const servidor = await crearApp();
    await empezar(servidor);
    const antes = estado();

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      vinculo: 'C'.repeat(43),
      ...cambio,
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(estado()).toEqual(antes);
  });

  it('sin configuración responde 503 sin gastar el state', async () => {
    const servidor = await crearApp({ GOOGLE_CLIENT_SECRET: '' });
    redis.valores.set(claveEstado('D'.repeat(43)), {
      valor: JSON.stringify({ provider: 'google' }),
      segundos: 600,
    });

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state: 'D'.repeat(43),
      vinculo: 'E'.repeat(43),
    });

    expect(respuesta.status).toBe(503);
    expect(respuesta.body).toEqual({
      message: 'El ingreso con Google no está disponible.',
      codigo: 'proveedor_no_disponible',
    });
    expect(redis.valores.has(claveEstado('D'.repeat(43)))).toBe(true);
  });

  it.each([
    ['true como texto', 'true'],
    ['true booleano', true],
  ])('Google acepta email_verified %s', async (_caso, valor) => {
    const servidor = await crearApp();
    proveedor.identidad = { ...IDENTIDAD_GOOGLE, email_verified: valor };

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.resultado).toBe('elegir_usuario');
  });

  it.each([
    ['false', false],
    ['"false"', 'false'],
    ['ausente', undefined],
  ])(
    'Google con email_verified %s responde 400 sin escribir (R14)',
    async (_caso, valor) => {
      const servidor = await crearApp();
      proveedor.identidad = { ...IDENTIDAD_GOOGLE, email_verified: valor };
      const { state, vinculo } = await empezar(servidor);
      const antes = estado();

      const respuesta = await volver(servidor, 'google', {
        code: CODIGO_PROVEEDOR,
        state,
        vinculo,
      });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toEqual(GOOGLE_SIN_VERIFICAR);
      expect(respuesta.headers['set-cookie']).toBeUndefined();
      // Solo se gastó el state.
      expect(estado()).toEqual({
        ...antes,
        valores: antes.valores.filter(
          ([clave]) => clave !== claveEstado(state),
        ),
      });
    },
  );

  it.each([
    ['verified false', { ...IDENTIDAD_DISCORD, verified: false }],
    ['sin email', { ...IDENTIDAD_DISCORD, email: null }],
  ])('Discord con %s responde 400 (R14)', async (_caso, identidad) => {
    const servidor = await crearApp();
    proveedor.identidad = identidad;

    const respuesta = await flujo(servidor, 'discord');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      message:
        'Tu email no está verificado en Discord. Verificalo ahí y probá de nuevo.',
      codigo: 'email_no_verificado_proveedor',
    });
    expect(users.usuarios).toEqual([]);
  });

  it('Discord: cambia el código en su endpoint y lee @me; guarda solo id y email (R13)', async () => {
    const servidor = await crearApp();
    proveedor.identidad = IDENTIDAD_DISCORD;

    const respuesta = await flujo(servidor, 'discord');

    expect(respuesta.status).toBe(200);
    expect(proveedor.formularios[0].url).toBe(
      'https://discord.com/api/oauth2/token',
    );
    expect(proveedor.formularios[0].campos.client_id).toBe('discord-id');
    expect(proveedor.lecturas[0].url).toBe('https://discord.com/api/users/@me');
    expect(redis.leer(clavePendiente(respuesta.body.pendiente))).toEqual({
      provider: 'discord',
      providerUserId: '80351110224678912',
      email: 'nuevo@ejemplo.com',
      vence: expect.any(Number),
    });
  });

  it('un método vinculado inicia sesión de 8 h en su cuenta (R16)', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'ana@ejemplo.com');
    const ana = usuario('ana@ejemplo.com');
    users.identidades.push({
      user_id: ana.id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'otro@ejemplo.com',
    });

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ resultado: 'sesion' });
    const [cookie] = cookies(respuesta);
    expect(cookies(respuesta)).toHaveLength(1);
    expect(cookie).toMatch(/^access_token=[^;]+;/);
    expect(cookie).toContain('Max-Age=28800');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    const me = await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie.split(';')[0]);
    expect(me.status).toBe(200);
    expect(me.body.id).toBe(ana.id);
  });

  it('un método vinculado a un admin no le da acceso (R37)', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'admin@ejemplo.com', 'admin');
    users.identidades.push({
      user_id: usuario('admin@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'admin@ejemplo.com',
    });

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(ADMIN_SIN_OAUTH);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });

  it('un método vinculado a una cuenta desactivada responde 403', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor);
    const ana = usuario('ana@ejemplo.com');
    ana.is_active = false;
    users.identidades.push({
      user_id: ana.id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'ana@ejemplo.com',
    });

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      message: 'Esta cuenta está desactivada.',
      codigo: 'cuenta_inactiva',
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });

  it('sin vínculo y con una cuenta con ese email responde 409 y no la toca (R17)', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'nuevo@ejemplo.com');
    const { state, vinculo } = await empezar(servidor);
    const antes = estado();

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'Ya existe una cuenta con ese email. Ingresá y vinculá Google desde tu cuenta.',
      codigo: 'email_existente',
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(estado()).toEqual({
      ...antes,
      valores: antes.valores.filter(([clave]) => clave !== claveEstado(state)),
    });
  });

  it('una cuenta pendiente con ese email no bloquea: pide el nombre y no la toca (W3)', async () => {
    const servidor = await crearApp();
    cuentaPendiente();
    const usuarios = copia(users.usuarios);

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      resultado: 'elegir_usuario',
      pendiente: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(users.usuarios).toEqual(usuarios);
    expect(users.identidades).toEqual([]);
  });

  it('si el proveedor rechaza el código responde 400 oauth_invalido', async () => {
    const servidor = await crearApp();
    proveedor.fallaToken = new ErrorProveedor(400);

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(proveedor.lecturas).toEqual([]);
  });

  it.each([
    ['el token falla sin respuesta', 'fallaToken', new ErrorProveedor()],
    ['el token responde 500', 'fallaToken', new ErrorProveedor(500)],
    ['la identidad responde 401', 'fallaIdentidad', new ErrorProveedor(401)],
  ] as const)(
    'si %s responde 503 sin escribir',
    async (_caso, campo, error) => {
      const servidor = await crearApp();
      proveedor[campo] = error;

      const respuesta = await flujo(servidor);

      expect(respuesta.status).toBe(503);
      expect(respuesta.body).toEqual({
        message:
          'No pudimos comunicarnos con Google. Probá de nuevo en unos minutos.',
        codigo: 'proveedor_no_disponible',
      });
      expect(users.usuarios).toEqual([]);
      expect(redis.valores.size).toBe(0);
    },
  );

  it.each([
    ['sin access_token', 'respuestaToken', { token_type: 'Bearer' }],
    [
      'una identidad sin sub',
      'identidad',
      { email: 'a@b.com', email_verified: true },
    ],
    ['una identidad que no es objeto', 'identidad', 'texto'],
  ] as const)('con %s responde 503', async (_caso, campo, valor) => {
    const servidor = await crearApp();
    (proveedor as unknown as Record<string, unknown>)[campo] = valor;

    const respuesta = await flujo(servidor);

    expect(respuesta.status).toBe(503);
    expect(respuesta.body.codigo).toBe('proveedor_no_disponible');
  });

  it('nunca registra tokens ni códigos en el log (R18)', async () => {
    const servidor = await crearApp();
    const registros = [
      vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {}),
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {}),
      vi.mocked(Logger.prototype.warn),
    ];
    expect((await flujo(servidor)).status).toBe(200);
    proveedor.fallaIdentidad = new ErrorProveedor(500);
    expect((await flujo(servidor)).status).toBe(503);
    proveedor.fallaToken = new ErrorProveedor(400);
    expect((await flujo(servidor)).status).toBe(400);

    const escrito = JSON.stringify(registros.map((r) => r.mock.calls));
    for (const secreto of [
      TOKEN_PROVEEDOR,
      CODIGO_PROVEEDOR,
      'google-secreto',
    ]) {
      expect(escrito).not.toContain(secreto);
    }
  });
});

describe('POST /auth/oauth/:provider/callback: vincular (R26)', () => {
  it('vincula el método a la cuenta de la sesión, sin cookie nueva', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);

    const respuesta = await flujo(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ resultado: 'vinculado' });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(users.identidades).toEqual([
      {
        user_id: usuario('ana@ejemplo.com').id,
        provider: 'google',
        provider_user_id: 'google-123',
        email: 'nuevo@ejemplo.com',
      },
    ]);
  });

  it('volver a vincular el mismo método a la misma cuenta responde vinculado', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    expect((await flujo(servidor, 'google', 'vincular', cookie)).status).toBe(
      200,
    );

    const respuesta = await flujo(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ resultado: 'vinculado' });
    expect(users.identidades).toHaveLength(1);
  });

  it('un método vinculado a otra cuenta responde 409 sin escribir', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'otra@ejemplo.com');
    users.identidades.push({
      user_id: usuario('otra@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'otra@ejemplo.com',
    });
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    const antes = copia(users.identidades);

    const respuesta = await flujo(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message: 'Ese método ya está vinculado a otra cuenta.',
      codigo: 'identidad_en_otra_cuenta',
    });
    expect(users.identidades).toEqual(antes);
  });

  it('una cuenta que ya tiene otro Google responde 409 sin escribir', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    users.identidades.push({
      user_id: usuario('ana@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-otro',
      email: 'ana@ejemplo.com',
    });
    const antes = copia(users.identidades);

    const respuesta = await flujo(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message: 'Tu cuenta ya tiene vinculada otra cuenta de Google.',
      codigo: 'proveedor_ya_vinculado',
    });
    expect(users.identidades).toEqual(antes);
  });

  it('si la cuenta pasó a admin durante el flujo responde 403 sin vincular (R37)', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'vincular',
      cookie,
    );
    usuario('ana@ejemplo.com').role = 'admin';

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(ADMIN_SIN_OAUTH);
    expect(users.identidades).toEqual([]);
  });

  it('vincular con email sin verificar en el proveedor responde 400 (R14)', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    proveedor.identidad = { ...IDENTIDAD_GOOGLE, email_verified: false };

    const respuesta = await flujo(servidor, 'google', 'vincular', cookie);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(GOOGLE_SIN_VERIFICAR);
    expect(users.identidades).toEqual([]);
  });
});

describe('POST /auth/oauth/complete', () => {
  async function pendienteNuevo(servidor: Servidor) {
    const respuesta = await flujo(servidor);
    expect(respuesta.body.resultado).toBe('elegir_usuario');
    return respuesta.body.pendiente as string;
  }

  it('crea la cuenta verificada sin contraseña con su método y abre sesión de 8 h (R17)', async () => {
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);

    const respuesta = await completar(servidor, pendiente, '  Nuevo_1 ');

    expect(respuesta.status).toBe(200);
    const [creado] = users.usuarios;
    expect(respuesta.body).toEqual({
      id: creado.id,
      email: 'nuevo@ejemplo.com',
      role: 'user',
      username: 'nuevo_1',
      borradoProgramadoPara: null,
    });
    expect(users.usuarios).toEqual([
      expect.objectContaining({
        email: 'nuevo@ejemplo.com',
        username: 'nuevo_1',
        password_hash: null,
        email_verified_at: expect.any(Date),
        role: 'user',
      }),
    ]);
    expect(users.identidades).toEqual([
      {
        user_id: creado.id,
        provider: 'google',
        provider_user_id: 'google-123',
        email: 'nuevo@ejemplo.com',
      },
    ]);
    const [cookie] = cookies(respuesta);
    expect(cookies(respuesta)).toHaveLength(1);
    expect(cookie).toMatch(/^access_token=[^;]+;/);
    expect(cookie).toContain('Max-Age=28800');
    expect(cookie).toContain('SameSite=Strict');
    expect(redis.valores.has(clavePendiente(pendiente))).toBe(false);

    // Después, el mismo método inicia sesión en la cuenta nueva (R16).
    const otra = await flujo(servidor);
    expect(otra.body).toEqual({ resultado: 'sesion' });
  });

  it('borra la cuenta pendiente con ese email y crea la nueva en su lugar (W3)', async () => {
    const servidor = await crearApp();
    const vieja = cuentaPendiente();
    const pendiente = await pendienteNuevo(servidor);

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(200);
    const [creado] = users.usuarios;
    expect(respuesta.body).toEqual({
      id: creado.id,
      email: 'nuevo@ejemplo.com',
      role: 'user',
      username: 'nuevo_1',
      borradoProgramadoPara: null,
    });
    expect(creado.id).not.toBe(vieja.id);
    expect(users.usuarios).toEqual([
      expect.objectContaining({
        email: 'nuevo@ejemplo.com',
        username: 'nuevo_1',
        password_hash: null,
        email_verified_at: expect.any(Date),
      }),
    ]);
    expect(users.identidades).toEqual([
      {
        user_id: creado.id,
        provider: 'google',
        provider_user_id: 'google-123',
        email: 'nuevo@ejemplo.com',
      },
    ]);
    expect(cookies(respuesta)[0]).toContain('Max-Age=28800');
    // La contraseña de la cuenta pendiente ya no sirve.
    await request(servidor)
      .post('/auth/login')
      .send({ email: 'nuevo@ejemplo.com', password: CLAVE })
      .expect(401);
  });

  it('si la cuenta pendiente quedó verificada en el medio responde 409 sin crear nada (W3)', async () => {
    const servidor = await crearApp();
    const vieja = cuentaPendiente();
    const pendiente = await pendienteNuevo(servidor);
    vieja.email_verified_at = new Date() as never;
    const usuarios = copia(users.usuarios);

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'Ya existe una cuenta con ese email. Ingresá y vinculá Google desde tu cuenta.',
      codigo: 'email_existente',
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(users.usuarios).toEqual(usuarios);
    expect(users.identidades).toEqual([]);
  });

  it('si el alta falla, la cuenta pendiente queda como estaba (W3)', async () => {
    const servidor = await crearApp();
    cuentaPendiente();
    const pendiente = await pendienteNuevo(servidor);
    const usuarios = copia(users.usuarios);
    users.identidades.push({
      user_id: randomUUID(),
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'otro@ejemplo.com',
    });

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.codigo).toBe('identidad_en_otra_cuenta');
    expect(users.usuarios).toEqual(usuarios);
  });

  it('si el alta falla por la base (503), el pendiente vuelve a Redis con el tiempo que le quedaba y se puede reintentar (A-006)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);
    const original = redis.valores.get(clavePendiente(pendiente))!.segundos;
    vi.setSystemTime(Date.now() + 60_000);
    vi.spyOn(users, 'crearConIdentidad').mockRejectedValueOnce(
      new Error('ECONNREFUSED'),
    );

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(503);
    expect(users.usuarios).toEqual([]);
    const devuelto = redis.valores.get(clavePendiente(pendiente));
    expect(devuelto?.segundos).toBeLessThanOrEqual(original - 60);
    expect(devuelto?.segundos).toBeGreaterThan(original - 62);
    await completar(servidor, pendiente, 'nuevo_1').expect(200);
    expect(users.usuarios).toHaveLength(1);
  });

  it('un pendiente que ya venció no vuelve a Redis tras un 503 (A-006)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);
    const original = redis.valores.get(clavePendiente(pendiente))!.segundos;
    // El doble de Redis no vence solo: se avanza el reloj de la aplicación.
    vi.spyOn(users, 'crearConIdentidad').mockImplementationOnce(async () => {
      vi.setSystemTime(Date.now() + (original + 1) * 1000);
      throw new Error('ECONNREFUSED');
    });

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(503);
    expect(redis.valores.has(clavePendiente(pendiente))).toBe(false);
  });

  it('el registro pendiente sirve una sola vez', async () => {
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);
    await completar(servidor, pendiente, 'nuevo_1').expect(200);
    const antes = estado();

    const respuesta = await completar(servidor, pendiente, 'nuevo_2');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(estado()).toEqual(antes);
  });

  it.each([
    ['reservado', 'admin', 'Ese nombre de usuario está reservado'],
    ['corto', 'ab', 'El nombre de usuario debe tener entre 3 y 20 caracteres'],
    [
      'con caracteres inválidos',
      'ana.b',
      'El nombre de usuario solo admite letras, números, _ y -',
    ],
  ])(
    'un nombre %s responde 400, no crea nada y el pendiente sigue sirviendo (R8, R9)',
    async (_caso, nombre, mensaje) => {
      const servidor = await crearApp();
      const pendiente = await pendienteNuevo(servidor);
      const antes = estado();

      const respuesta = await completar(servidor, pendiente, nombre);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toEqual({
        statusCode: 400,
        message: mensaje,
        error: 'Bad Request',
      });
      expect(respuesta.headers['set-cookie']).toBeUndefined();
      expect(estado()).toEqual(antes);
      await completar(servidor, pendiente, 'nuevo_1').expect(200);
    },
  );

  it('un nombre tomado responde 409, no crea nada y el pendiente sigue sirviendo', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'tomado@ejemplo.com');
    const pendiente = await pendienteNuevo(servidor);
    const antes = estado();

    const respuesta = await completar(servidor, pendiente, 'Tomado');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      statusCode: 409,
      message: 'Ese nombre de usuario ya está en uso',
      error: 'Conflict',
    });
    expect(estado()).toEqual(antes);
    await completar(servidor, pendiente, 'nuevo_1').expect(200);
  });

  it('si el nombre se ocupa durante el alta, el pendiente vuelve a servir', async () => {
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);
    users.conflictoAlCrear = 'Ese nombre de usuario ya está en uso';

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.message).toBe('Ese nombre de usuario ya está en uso');
    expect(users.usuarios).toEqual([]);
    expect(redis.valores.has(clavePendiente(pendiente))).toBe(true);
    users.conflictoAlCrear = undefined;
    await completar(servidor, pendiente, 'nuevo_2').expect(200);
  });

  it('si mientras tanto se registró ese email responde 409 y gasta el pendiente', async () => {
    const servidor = await crearApp();
    const pendiente = await pendienteNuevo(servidor);
    await cuentaConSesion(servidor, 'nuevo@ejemplo.com');
    const usuarios = copia(users.usuarios);

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      message:
        'Ya existe una cuenta con ese email. Ingresá y vinculá Google desde tu cuenta.',
      codigo: 'email_existente',
    });
    expect(users.usuarios).toEqual(usuarios);
    expect(users.identidades).toEqual([]);
    expect(redis.valores.has(clavePendiente(pendiente))).toBe(false);
  });

  it.each([
    ['un pendiente desconocido', 'F'.repeat(43)],
    ['un pendiente con caracteres raros', 'x:y'],
  ])('con %s responde 400 sin escribir', async (_caso, pendiente) => {
    const servidor = await crearApp();
    await pendienteNuevo(servidor);
    const antes = estado();

    const respuesta = await completar(servidor, pendiente, 'nuevo_1');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
    expect(estado()).toEqual(antes);
  });

  it('un pendiente desconocido no revela si el nombre está tomado', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'tomado@ejemplo.com');

    const respuesta = await completar(servidor, 'F'.repeat(43), 'tomado');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
  });

  it('sin JWT_SECRET responde 503 sin gastar el pendiente', async () => {
    const servidor = await crearApp({ JWT_SECRET: '' });
    redis.valores.set(clavePendiente('G'.repeat(43)), {
      valor: JSON.stringify({
        provider: 'google',
        providerUserId: 'google-123',
        email: 'nuevo@ejemplo.com',
        vence: Date.now() + 900_000,
      }),
      segundos: 900,
    });

    const respuesta = await completar(servidor, 'G'.repeat(43), 'nuevo_1');

    expect(respuesta.status).toBe(503);
    expect(users.usuarios).toEqual([]);
    expect(redis.valores.has(clavePendiente('G'.repeat(43)))).toBe(true);
  });

  it('responde 400 sin campos obligatorios', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/oauth/complete')
      .send({ username: 'nuevo_1' });

    expect(respuesta.status).toBe(400);
    expect(users.usuarios).toEqual([]);
  });
});

describe('modo confirmar (T6, R29)', () => {
  /** Ana con Google vinculado: el proveedor falso devuelve su identidad. */
  async function anaConGoogle(servidor: Servidor) {
    const cookie = await cuentaConSesion(servidor);
    users.identidades.push({
      user_id: usuario('ana@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'ana@ejemplo.com',
    });
    return cookie;
  }

  const claveReauth = (id: string, cookie: string) =>
    `auth:reauth:${id}:${claimsDe(cookie).jti}`;

  it('el modo inválido nombra los tres modos', async () => {
    const servidor = await crearApp();

    const respuesta = await iniciar(servidor, 'google', 'otro');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toEqual([
      'modo debe ser ingresar, vincular o confirmar',
    ]);
  });

  it('sin sesión responde 401 sin escribir', async () => {
    const servidor = await crearApp();

    const respuesta = await iniciar(servidor, 'google', 'confirmar');

    expect(respuesta.status).toBe(401);
    expect(redis.valores.size).toBe(0);
    expect(redis.contadores.size).toBe(0);
  });

  it('con sesión de admin responde 403 sin escribir (R37)', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(
      servidor,
      'admin@ejemplo.com',
      'admin',
    );

    const respuesta = await iniciar(servidor, 'google', 'confirmar', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(ADMIN_SIN_OAUTH);
    expect(redis.valores.size).toBe(0);
  });

  it('la identidad de la misma cuenta deja la confirmación 10 min en Redis, sin cookie ni vínculo nuevo', async () => {
    const servidor = await crearApp();
    const cookie = await anaConGoogle(servidor);
    const { state } = await empezar(servidor, 'google', 'confirmar', cookie);
    expect(redis.leer(claveEstado(state))).toEqual(
      expect.objectContaining({
        modo: 'confirmar',
        userId: usuario('ana@ejemplo.com').id,
        tokenVersion: 1,
        jti: claimsDe(cookie).jti,
      }),
    );
    const identidades = copia(users.identidades);
    const usuarios = copia(users.usuarios);

    const respuesta = await flujo(servidor, 'google', 'confirmar', cookie);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ resultado: 'confirmado' });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    const id = usuario('ana@ejemplo.com').id;
    expect(redis.valores.get(claveReauth(id, cookie))?.segundos).toBe(600);
    expect(users.identidades).toEqual(identidades);
    expect(users.usuarios).toEqual(usuarios);
  });

  it('la identidad de otra cuenta responde 403 sin confirmar', async () => {
    const servidor = await crearApp();
    await cuentaConSesion(servidor, 'otra@ejemplo.com');
    users.identidades.push({
      user_id: usuario('otra@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'otra@ejemplo.com',
    });
    const cookie = await cuentaConSesion(servidor);
    const identidades = copia(users.identidades);

    const respuesta = await flujo(servidor, 'google', 'confirmar', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      message: 'Esa cuenta de Google no está vinculada a tu cuenta.',
      codigo: 'reautenticacion_invalida',
    });
    expect(
      redis.valores.has(claveReauth(usuario('ana@ejemplo.com').id, cookie)),
    ).toBe(false);
    expect(users.identidades).toEqual(identidades);
  });

  it('una identidad sin vincular responde 403 y no se vincula', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);

    const respuesta = await flujo(servidor, 'google', 'confirmar', cookie);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.codigo).toBe('reautenticacion_invalida');
    expect(users.identidades).toEqual([]);
    expect(
      [...redis.valores.keys()].some((k) => k.startsWith('auth:reauth:')),
    ).toBe(false);
  });

  it('si la cuenta pasó a admin durante el flujo responde 403 sin confirmar (R37)', async () => {
    const servidor = await crearApp();
    const cookie = await anaConGoogle(servidor);
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'confirmar',
      cookie,
    );
    usuario('ana@ejemplo.com').role = 'admin';

    const respuesta = await volver(servidor, 'google', {
      code: CODIGO_PROVEEDOR,
      state,
      vinculo,
    });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual(ADMIN_SIN_OAUTH);
    expect(
      redis.valores.has(claveReauth(usuario('ana@ejemplo.com').id, cookie)),
    ).toBe(false);
  });
});

describe('POST /auth/oauth/complete: nombre de la cuenta pendiente (W3)', () => {
  it('elegir el mismo nombre que tenía la cuenta pendiente de ese email no da 409', async () => {
    const servidor = await crearApp();
    const vieja = cuentaPendiente();
    const respuesta = await flujo(servidor);
    const { pendiente } = respuesta.body as { pendiente: string };

    const creada = await completar(servidor, pendiente, 'Pendiente_1');

    expect(creada.status).toBe(200);
    expect(creada.body).toEqual({
      id: users.usuarios[0].id,
      email: 'nuevo@ejemplo.com',
      role: 'user',
      username: 'pendiente_1',
      borradoProgramadoPara: null,
    });
    expect(users.usuarios).toHaveLength(1);
    expect(users.usuarios[0].id).not.toBe(vieja.id);
  });

  it('el nombre de la pendiente de otro email sigue dando 409', async () => {
    const servidor = await crearApp();
    cuentaPendiente('otro@ejemplo.com');
    const respuesta = await flujo(servidor);
    const { pendiente } = respuesta.body as { pendiente: string };
    const antes = estado();

    const creada = await completar(servidor, pendiente, 'pendiente_1');

    expect(creada.status).toBe(409);
    expect(creada.body.message).toBe('Ese nombre de usuario ya está en uso');
    expect(estado()).toEqual(antes);
  });
});

describe('vínculo atado a la sesión (A-002/B-005)', () => {
  const rechazado = (respuesta: request.Response) => {
    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(OAUTH_INVALIDO);
  };

  it('vincular tras cambiar la contraseña (token_version) responde 400 sin vincular', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'vincular',
      cookie,
    );
    usuario('ana@ejemplo.com').token_version += 1;

    rechazado(
      await volver(servidor, 'google', {
        code: CODIGO_PROVEEDOR,
        state,
        vinculo,
      }),
    );

    expect(users.identidades).toEqual([]);
  });

  it('vincular con la sesión ya cerrada (jti revocado) responde 400 sin vincular', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    await marcar(cookie);
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'vincular',
      cookie,
    );
    await request(servidor)
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    rechazado(
      await volver(servidor, 'google', {
        code: CODIGO_PROVEEDOR,
        state,
        vinculo,
      }),
    );

    expect(users.identidades).toEqual([]);
  });

  it('confirmar con la sesión ya cerrada responde 400 sin dejar la marca', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    users.identidades.push({
      user_id: usuario('ana@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'ana@ejemplo.com',
    });
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'confirmar',
      cookie,
    );
    await request(servidor)
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    rechazado(
      await volver(servidor, 'google', {
        code: CODIGO_PROVEEDOR,
        state,
        vinculo,
      }),
    );

    expect(
      [...redis.valores.keys()].some((k) => k.startsWith('auth:reauth:')),
    ).toBe(false);
  });

  it('confirmar tras cambiar la contraseña responde 400 sin dejar la marca', async () => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);
    users.identidades.push({
      user_id: usuario('ana@ejemplo.com').id,
      provider: 'google',
      provider_user_id: 'google-123',
      email: 'ana@ejemplo.com',
    });
    const { state, vinculo } = await empezar(
      servidor,
      'google',
      'confirmar',
      cookie,
    );
    usuario('ana@ejemplo.com').token_version += 1;

    rechazado(
      await volver(servidor, 'google', {
        code: CODIGO_PROVEEDOR,
        state,
        vinculo,
      }),
    );

    expect(
      [...redis.valores.keys()].some((k) => k.startsWith('auth:reauth:')),
    ).toBe(false);
  });
});

describe('confirmación visible del proveedor (A-004/B-006)', () => {
  it.each([
    ['google', 'select_account'],
    ['discord', 'consent'],
  ])('%s: el modo confirmar pide prompt=%s', async (provider, prompt) => {
    const servidor = await crearApp();
    const cookie = await cuentaConSesion(servidor);

    const { url } = await empezar(servidor, provider, 'confirmar', cookie);

    expect(url.searchParams.get('prompt')).toBe(prompt);
  });

  it.each(['google', 'discord'])(
    '%s: ingresar y vincular no cambian (sin prompt)',
    async (provider) => {
      const servidor = await crearApp();
      const cookie = await cuentaConSesion(servidor);
      await marcar(cookie);

      const ingresar = await empezar(servidor, provider, 'ingresar');
      const vincular = await empezar(servidor, provider, 'vincular', cookie);

      expect(ingresar.url.searchParams.has('prompt')).toBe(false);
      expect(vincular.url.searchParams.has('prompt')).toBe(false);
    },
  );
});
