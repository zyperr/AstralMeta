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
import { EmailCode } from '../users/email-code.entity.js';
import { PasswordService } from '../users/password.service.js';
import { UsersModule } from '../users/users.module.js';
import { UsersService } from '../users/users.service.js';
import {
  CodigosEnMemoria,
  copia,
  EmailFalso,
  RedisEnMemoria,
  UsuariosEnMemoria,
} from './en-memoria.fake-spec.js';
import { RegistroModule } from './registro.module.js';

const SECRETO = 's'.repeat(32);
const CLAVE = 'Una-clave-larga-de-prueba1';
const EMAIL = 'ana@ejemplo.com';
const ENVIADO = { mensaje: 'Te enviamos un código' };
const CODIGO_INCORRECTO = {
  statusCode: 400,
  message: 'El código es incorrecto o venció. Pedí uno nuevo.',
  error: 'Bad Request',
};
const ESPERA = 'Esperá un momento antes de pedir otro código.';
const DEMASIADOS_INTENTOS =
  'Demasiados intentos. Esperá unos minutos antes de probar otro código.';

let users: UsuariosEnMemoria;
let redis: RedisEnMemoria;
let codigos: CodigosEnMemoria;
let email: EmailFalso;
let app: INestApplication | undefined;

const hashOriginal = bcrypt.hash.bind(bcrypt);

async function crearApp(env: Record<string, string> = {}) {
  const variables = {
    NODE_ENV: 'test',
    JWT_SECRET: SECRETO,
    WEB_PROXY_SECRET: '',
    ...env,
  };
  for (const [nombre, valor] of Object.entries(variables)) {
    vi.stubEnv(nombre, valor);
  }

  const modulo = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      AuthModule,
      RegistroModule,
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
    .compile();

  app = modulo.createNestApplication({ logger: false });
  configurarApp(app);
  await app.init();
  return app.getHttpServer();
}

type Servidor = Awaited<ReturnType<typeof crearApp>>;

const registrar = (servidor: Servidor, cuerpo: Record<string, unknown> = {}) =>
  request(servidor)
    .post('/auth/register')
    .send({ email: EMAIL, password: CLAVE, username: 'Ana_01', ...cuerpo });

const verificar = (
  servidor: Servidor,
  codigo: unknown,
  correo = EMAIL,
  password = CLAVE,
  username = 'Ana_01',
) =>
  request(servidor)
    .post('/auth/verify-email')
    .send({ email: correo, codigo, password, username });

const reenviar = (servidor: Servidor, correo = EMAIL) =>
  request(servidor).post('/auth/verify-email/resend').send({ email: correo });

const disponible = (servidor: Servidor, u?: string) =>
  request(servidor)
    .get('/auth/username-available')
    .query(u === undefined ? {} : { u });

const entrar = (servidor: Servidor, cuerpo: Record<string, unknown> = {}) =>
  request(servidor)
    .post('/auth/login')
    .send({ email: EMAIL, password: CLAVE, ...cuerpo });

const estado = () =>
  copia({
    usuarios: users.usuarios,
    codigos: codigos.filas,
    enviados: email.enviados,
  });

/** Deja terminar el trabajo en segundo plano (envíos fallidos y su cupo). */
const vaciar = async () => {
  for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
};

/** Si la respuesta esperara al envío colgado, el pedido vence (R36). */
const SIN_ESPERAR_MS = 2000;

/** Rechazos de promesas sin manejar mientras corre el test. */
function vigilarRechazos(): unknown[] {
  const rechazos: unknown[] = [];
  const anotar = (motivo: unknown) => rechazos.push(motivo);
  process.on('unhandledRejection', anotar);
  onTestFinished(() => {
    process.off('unhandledRejection', anotar);
  });
  return rechazos;
}

beforeEach(() => {
  vi.spyOn(bcrypt, 'hash').mockImplementation(((clave: string) =>
    hashOriginal(clave, 4)) as never);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  users = new UsuariosEnMemoria();
  redis = new RedisEnMemoria();
  codigos = new CodigosEnMemoria();
  email = new EmailFalso();
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /auth/register', () => {
  it('responde 202 "Te enviamos un código" sin cookie (R1, R2)', async () => {
    const servidor = await crearApp();

    const respuesta = await registrar(servidor, {
      email: '  Ana@Ejemplo.COM ',
    });

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(users.usuarios).toEqual([
      expect.objectContaining({
        email: EMAIL,
        username: expect.stringMatching(/^usuario-[0-9a-f]{12}$/),
        email_verified_at: null,
      }),
    ]);
    expect(email.enviados).toHaveLength(1);
  });

  it('con un email ya verificado responde exactamente igual (R6)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    await verificar(servidor, email.ultimoCodigo(EMAIL)).expect(200);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });

    const respuesta = await registrar(servidor, { username: 'otra_cosa' });

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(email.enviados.at(-1)?.subject).toBe(
      'Ya tenés una cuenta en AstralMeta',
    );
    expect(users.usuarios[0].username).toBe('ana_01');
  });

  it('responde 409 si el nombre ya está en uso, sin escribir', async () => {
    const servidor = await crearApp();
    await cuentaVerificada({ email: 'otra@ejemplo.com', username: 'ana_01' });
    const antes = estado();

    const respuesta = await registrar(servidor);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      statusCode: 409,
      message: 'Ese nombre de usuario ya está en uso',
      error: 'Conflict',
    });
    expect(estado()).toEqual(antes);
  });

  it('registrar un nombre libre no revela el estado del email (R6)', async () => {
    const servidor = await crearApp();
    await cuentaVerificada({ email: 'verificada@ejemplo.com' });
    await registrar(servidor, {
      email: 'pendiente@ejemplo.com',
      username: 'previo_1',
    }).expect(202);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });

    const resultados = [];
    for (const [correo, username] of [
      ['nueva@ejemplo.com', 'fresco_a'],
      ['pendiente@ejemplo.com', 'fresco_b'],
      ['verificada@ejemplo.com', 'fresco_c'],
    ]) {
      const alta = await registrar(servidor, { email: correo, username });
      const consulta = await disponible(servidor, username);
      resultados.push({
        alta: [alta.status, alta.body, alta.headers['set-cookie']],
        consulta: [consulta.status, consulta.body],
      });
    }

    expect(resultados[0]).toEqual({
      alta: [202, ENVIADO, undefined],
      consulta: [200, { disponible: true }],
    });
    expect(resultados[1]).toEqual(resultados[0]);
    expect(resultados[2]).toEqual(resultados[0]);
  });

  it.each([
    [
      'un nombre reservado',
      { username: 'astralmeta' },
      'Ese nombre de usuario está reservado',
    ],
    [
      'una contraseña corta',
      { password: 'corta' },
      'La contraseña debe tener al menos 12 caracteres',
    ],
    [
      'una contraseña sin mayúscula ni número',
      { password: 'clave-sin-variedad' },
      'A la contraseña le falta una mayúscula y un número',
    ],
  ])('responde 400 con %s', async (_caso, cambios, mensaje) => {
    const servidor = await crearApp();

    const respuesta = await registrar(servidor, cambios);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toBe(mensaje);
    expect(estado()).toEqual({ usuarios: [], codigos: [], enviados: [] });
    expect(redis.contadores.size).toBe(0);
  });

  it.each([
    ['sin cuerpo', undefined],
    ['sin nombre', { email: EMAIL, password: CLAVE }],
    [
      'un email inválido',
      { email: 'no-es-email', password: CLAVE, username: 'ana' },
    ],
    ['un nombre numérico', { email: EMAIL, password: CLAVE, username: 5 }],
    [
      'un campo de más',
      { email: EMAIL, password: CLAVE, username: 'ana', role: 'admin' },
    ],
  ])('responde 400 con %s sin escribir', async (_caso, cuerpo) => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/register')
      .send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(JSON.stringify(respuesta.body)).not.toContain(CLAVE);
    expect(estado()).toEqual({ usuarios: [], codigos: [], enviados: [] });
  });

  it('responde 429 con Retry-After si se repite antes del minuto (R4)', async () => {
    const servidor = await crearApp();
    await registrar(servidor).expect(202);
    const antes = estado();

    const respuesta = await registrar(servidor, { password: `${CLAVE}-2` });

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({ statusCode: 429, message: ESPERA });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(respuesta.headers['retry-after'])).toBeLessThanOrEqual(60);
    expect(estado()).toEqual(antes);
  });

  it('responde 202 aunque el email no salga y no devuelve el cupo (R36, B-002)', async () => {
    const servidor = await crearApp();
    const rechazos = vigilarRechazos();
    email.falla = true;

    const respuesta = await registrar(servidor);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
    await vaciar();
    expect(rechazos).toEqual([]);
    email.falla = false;
    await registrar(servidor).expect(429);
    expect(email.enviados).toHaveLength(0);
  });

  it('responde 202 sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    const servidor = await crearApp();
    email.cuelga = true;

    const respuesta = await registrar(servidor).timeout(SIN_ESPERAR_MS);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
    expect(email.intentados).toHaveLength(1);
  });

  it('sin Redis sigue respondiendo 503 sin escribir', async () => {
    const servidor = await crearApp();
    redis.caido = true;

    const respuesta = await registrar(servidor);

    expect(respuesta.status).toBe(503);
    expect(estado()).toEqual({ usuarios: [], codigos: [], enviados: [] });
  });
});

describe('POST /auth/verify-email', () => {
  it('con el código correcto responde 200 con el usuario y la cookie de 8 h', async () => {
    const servidor = await crearApp();
    await registrar(servidor);

    const respuesta = await verificar(servidor, email.ultimoCodigo(EMAIL));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      id: users.usuarios[0].id,
      email: EMAIL,
      role: 'user',
      username: 'ana_01',
      borradoProgramadoPara: null,
    });
    const [cookie] = respuesta.headers['set-cookie'] as unknown as string[];
    expect(cookie).toMatch(/^access_token=[\w-]+\.[\w-]+\.[\w-]+;/);
    expect(cookie).toContain('Max-Age=28800;');
    expect(cookie).toContain('HttpOnly');
    const me = await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie.split(';')[0]);
    expect(me.status).toBe(200);
    expect(me.body.username).toBe('ana_01');
  });

  it('con un nombre tomado responde 409 y el mismo código sirve con otro', async () => {
    const servidor = await crearApp();
    await cuentaVerificada({ email: 'otra@ejemplo.com', username: 'tomado' });
    await registrar(servidor);
    const codigo = email.ultimoCodigo(EMAIL);

    for (const correo of [EMAIL, 'nadie@ejemplo.com']) {
      const respuesta = await verificar(
        servidor,
        codigo,
        correo,
        CLAVE,
        'Tomado',
      );
      expect(respuesta.status).toBe(409);
      expect(respuesta.body).toEqual({
        statusCode: 409,
        message: 'Ese nombre de usuario ya está en uso',
        error: 'Conflict',
      });
      expect(respuesta.headers['set-cookie']).toBeUndefined();
    }

    const respuesta = await verificar(servidor, codigo);
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.username).toBe('ana_01');
  });

  it.each([
    ['un código incorrecto', 'incorrecto'],
    ['un código con letras', '12a456'],
    ['un email sin cuenta', 'sin-cuenta'],
  ])('con %s responde 400 sin cookie', async (_caso, tipo) => {
    const servidor = await crearApp();
    await registrar(servidor);
    const codigo = email.ultimoCodigo(EMAIL);
    const otro = codigo === '000000' ? '111111' : '000000';
    const antes = copia(users.usuarios);

    const respuesta =
      tipo === 'sin-cuenta'
        ? await verificar(servidor, codigo, 'nadie@ejemplo.com')
        : await verificar(servidor, tipo === 'incorrecto' ? otro : '12a456');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(CODIGO_INCORRECTO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(users.usuarios).toEqual(antes);
  });

  it('el código sirve una sola vez', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    const codigo = email.ultimoCodigo(EMAIL);
    await verificar(servidor, codigo).expect(200);

    // Con otro nombre: el anterior ya quedó reservado y daría 409 (R6).
    const respuesta = await verificar(
      servidor,
      codigo,
      EMAIL,
      CLAVE,
      'otro_nombre',
    );

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(CODIGO_INCORRECTO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });

  it('al quinto intento fallido el código queda anulado (R3)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    const codigo = email.ultimoCodigo(EMAIL);
    const otro = codigo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await verificar(servidor, otro).expect(400);

    await verificar(servidor, codigo).expect(400);
  });

  it('quien pisó el registro no deja su contraseña en la cuenta (R7, JD-A-002)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
    await registrar(servidor, {
      password: 'Clave-del-atacante-123',
      username: 'atacante',
    }).expect(202);
    const codigo = email.ultimoCodigo(EMAIL);
    const otro = codigo === '000000' ? '111111' : '000000';

    const victima = await verificar(servidor, codigo, EMAIL, CLAVE);
    const atacante = await verificar(
      servidor,
      otro,
      EMAIL,
      'Clave-del-atacante-123',
    );

    for (const respuesta of [victima, atacante]) {
      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toEqual(CODIGO_INCORRECTO);
      expect(respuesta.headers['set-cookie']).toBeUndefined();
    }
    expect(users.usuarios[0].email_verified_at).toBeNull();
    await entrar(servidor, { password: 'Clave-del-atacante-123' }).expect(403);
  });

  it('responde 429 con Retry-After tras 20 intentos rechazados desde la IP (R3)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    const codigo = email.ultimoCodigo(EMAIL);
    for (let i = 0; i < 20; i++) {
      await verificar(
        servidor,
        '000000',
        EMAIL,
        'otra-clave-cualquiera',
      ).expect(400);
    }
    const antes = estado();

    const respuesta = await verificar(servidor, codigo);

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: DEMASIADOS_INTENTOS,
    });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(estado()).toEqual(antes);
  });

  it.each([
    ['sin código', { email: EMAIL, password: CLAVE, username: 'ana' }],
    ['sin contraseña', { email: EMAIL, codigo: '123456', username: 'ana' }],
    ['sin nombre', { email: EMAIL, codigo: '123456', password: CLAVE }],
    [
      'un código numérico',
      { email: EMAIL, codigo: 123456, password: CLAVE, username: 'ana' },
    ],
    [
      'un campo de más',
      {
        email: EMAIL,
        codigo: '123456',
        password: CLAVE,
        username: 'ana',
        x: 1,
      },
    ],
  ])('responde 400 con %s', async (_caso, cuerpo) => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/verify-email')
      .send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });
});

describe('POST /auth/verify-email/resend', () => {
  it('responde 202 igual exista o no la cuenta', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });

    const pendiente = await reenviar(servidor);
    const inexistente = await reenviar(servidor, 'nadie@ejemplo.com');

    for (const respuesta of [pendiente, inexistente]) {
      expect(respuesta.status).toBe(202);
      expect(respuesta.body).toEqual(ENVIADO);
      expect(respuesta.headers['set-cookie']).toBeUndefined();
    }
    expect(email.enviados.map((m) => m.to)).toEqual([EMAIL, EMAIL]);
  });

  it('responde 429 con Retry-After antes del minuto (R4)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);

    const respuesta = await reenviar(servidor);

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({ statusCode: 429, message: ESPERA });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(email.enviados).toHaveLength(1);
  });

  it('responde 202 aunque el email no salga y no devuelve el cupo (R36, B-002)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
    const rechazos = vigilarRechazos();
    email.falla = true;

    const respuesta = await reenviar(servidor);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
    await vaciar();
    expect(rechazos).toEqual([]);
    email.falla = false;
    await reenviar(servidor).expect(429);
    expect(email.enviados).toHaveLength(1);
  });

  it('responde 202 sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
    email.cuelga = true;

    const respuesta = await reenviar(servidor).timeout(SIN_ESPERAR_MS);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(ENVIADO);
  });

  it('responde 400 sin email válido', async () => {
    const servidor = await crearApp();

    await reenviar(servidor, 'no-es-email').expect(400);
  });
});

describe('GET /auth/username-available', () => {
  it('responde si el nombre está libre o tomado', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    await verificar(servidor, email.ultimoCodigo(EMAIL)).expect(200);

    const libre = await disponible(servidor, 'libre_1');
    const tomado = await disponible(servidor, 'ANA_01');

    expect(libre.status).toBe(200);
    expect(libre.body).toEqual({ disponible: true });
    expect(tomado.body).toEqual({
      disponible: false,
      motivo: 'Ese nombre de usuario ya está en uso',
    });
  });

  it('un nombre inválido devuelve el motivo', async () => {
    const servidor = await crearApp();

    const respuesta = await disponible(servidor, 'ab');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      disponible: false,
      motivo: 'El nombre de usuario debe tener entre 3 y 20 caracteres',
    });
  });

  it('sin el parámetro u responde 400', async () => {
    const servidor = await crearApp();

    await disponible(servidor).expect(400);
  });

  it('responde 429 con Retry-After tras 30 consultas por minuto', async () => {
    const servidor = await crearApp();
    for (let i = 0; i < 30; i++) {
      await disponible(servidor, `nombre_${i}`).expect(200);
    }

    const respuesta = await disponible(servidor, 'nombre_30');

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: 'Demasiados intentos. Probá de nuevo en unos segundos.',
    });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('login de una cuenta registrada', () => {
  it('sin verificar responde 403 solo con la contraseña correcta (R5)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);

    const correcta = await entrar(servidor);
    const incorrecta = await entrar(servidor, {
      password: 'otra-clave-cualquiera',
    });

    expect(correcta.status).toBe(403);
    expect(correcta.body).toEqual({
      message: 'Tenés que verificar tu email antes de ingresar.',
      codigo: 'email_no_verificado',
    });
    expect(correcta.headers['set-cookie']).toBeUndefined();
    expect(incorrecta.status).toBe(401);
  });

  it('después de verificar entra, y con "recordar" la cookie dura 30 días (R20)', async () => {
    const servidor = await crearApp();
    await registrar(servidor);
    await verificar(servidor, email.ultimoCodigo(EMAIL)).expect(200);

    const normal = await entrar(servidor);
    const recordada = await entrar(servidor, { recordar: true });

    expect(normal.status).toBe(200);
    expect(String(normal.headers['set-cookie'])).toContain('Max-Age=28800;');
    expect(recordada.status).toBe(200);
    expect(String(recordada.headers['set-cookie'])).toContain(
      'Max-Age=2592000;',
    );
  });
});

const OLVIDE = {
  mensaje: 'Si el email tiene una cuenta, te enviamos un código.',
};
const CLAVE_NUEVA = 'Una-clave-nueva-de-prueba1';

const olvide = (servidor: Servidor, correo = EMAIL) =>
  request(servidor).post('/auth/password/forgot').send({ email: correo });

const restablecer = (
  servidor: Servidor,
  cuerpo: Record<string, unknown> = {},
) =>
  request(servidor)
    .post('/auth/password/reset')
    .send({ email: EMAIL, password: CLAVE_NUEVA, ...cuerpo });

/** Cuenta verificada de rol `user` que entra con CLAVE. */
async function cuentaVerificada(
  datos: Partial<(typeof users.usuarios)[number]> = {},
) {
  const usuario = {
    id: crypto.randomUUID(),
    email: EMAIL,
    username: 'ana',
    password_hash: await hashOriginal(CLAVE, 4),
    email_verified_at: new Date('2026-01-01T00:00:00Z'),
    role: 'user' as const,
    is_active: true,
    token_version: 1,
    ...datos,
  };
  users.usuarios.push(usuario);
  return usuario;
}

describe('POST /auth/password/forgot (R22)', () => {
  it.each([
    ['una cuenta verificada', {}, 1],
    ['un email sin cuenta', null, 0],
    ['una cuenta admin', { role: 'admin' as const, username: null }, 0],
    ['una cuenta sin verificar', { email_verified_at: null }, 0],
  ])('con %s responde 202 siempre igual', async (_caso, datos, enviados) => {
    const servidor = await crearApp();
    if (datos) await cuentaVerificada(datos);
    const usuarios = copia(users.usuarios);

    const respuesta = await olvide(servidor, '  Ana@Ejemplo.COM ');

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(OLVIDE);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(users.usuarios).toEqual(usuarios);
    expect(email.enviados).toHaveLength(enviados);
    expect(codigos.filas).toHaveLength(enviados);
    if (enviados) {
      expect(email.enviados[0]).toMatchObject({
        to: EMAIL,
        subject: 'Tu código para cambiar la contraseña de AstralMeta',
      });
    }
  });

  it('responde 429 con Retry-After antes del minuto, exista o no la cuenta (R4)', async () => {
    const servidor = await crearApp();
    await cuentaVerificada();
    await olvide(servidor).expect(202);
    await olvide(servidor, 'nadie@ejemplo.com').expect(202);
    const antes = estado();
    const contadores = copia([...redis.contadores]);

    for (const correo of [EMAIL, 'nadie@ejemplo.com']) {
      const respuesta = await olvide(servidor, correo);
      expect(respuesta.status).toBe(429);
      expect(respuesta.body).toEqual({ statusCode: 429, message: ESPERA });
      expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
      expect(Number(respuesta.headers['retry-after'])).toBeLessThanOrEqual(60);
    }
    expect(estado()).toEqual(antes);
    expect([...redis.contadores]).toEqual(contadores);
  });

  it('responde 202 aunque el email no salga y no devuelve el cupo (R36, B-002)', async () => {
    const servidor = await crearApp();
    await cuentaVerificada();
    const rechazos = vigilarRechazos();
    email.falla = true;

    const respuesta = await olvide(servidor);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(OLVIDE);
    await vaciar();
    expect(rechazos).toEqual([]);
    expect(redis.contadores.size).toBeGreaterThan(0);
    email.falla = false;
    await olvide(servidor).expect(429);
    expect(email.enviados).toHaveLength(0);
  });

  it('responde 202 sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    const servidor = await crearApp();
    await cuentaVerificada();
    email.cuelga = true;

    const respuesta = await olvide(servidor).timeout(SIN_ESPERAR_MS);

    expect(respuesta.status).toBe(202);
    expect(respuesta.body).toEqual(OLVIDE);
  });

  it('sin Redis sigue respondiendo 503 sin enviar', async () => {
    const servidor = await crearApp();
    await cuentaVerificada();
    redis.caido = true;

    const respuesta = await olvide(servidor);

    expect(respuesta.status).toBe(503);
    expect(email.intentados).toHaveLength(0);
  });

  it.each([
    ['un email inválido', { email: 'no-es-email' }],
    ['sin email', {}],
    ['un campo de más', { email: EMAIL, x: 1 }],
  ])('responde 400 con %s sin enviar ni contar', async (_caso, cuerpo) => {
    const servidor = await crearApp();
    await cuentaVerificada();

    const respuesta = await request(servidor)
      .post('/auth/password/forgot')
      .send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(email.enviados).toHaveLength(0);
    expect(redis.contadores.size).toBe(0);
  });
});

describe('POST /auth/password/reset (R23, R24)', () => {
  async function pedirCodigo(servidor: Servidor) {
    await olvide(servidor).expect(202);
    return email.ultimoCodigo(EMAIL);
  }

  it('responde 204 sin cookie, cierra las sesiones y avisa por email (R23)', async () => {
    const servidor = await crearApp();
    const usuario = await cuentaVerificada();
    const login = await request(servidor)
      .post('/auth/login')
      .send({ email: EMAIL, password: CLAVE })
      .expect(200);
    const sesion = String(login.headers['set-cookie']).split(';')[0];
    await request(servidor).get('/auth/me').set('Cookie', sesion).expect(200);
    const codigo = await pedirCodigo(servidor);

    const respuesta = await restablecer(servidor, { codigo });

    expect(respuesta.status).toBe(204);
    expect(respuesta.text).toBe('');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(usuario.token_version).toBe(2);
    expect(codigos.filas).toHaveLength(0);
    expect(email.enviados.at(-1)).toMatchObject({
      to: EMAIL,
      subject: 'Tu contraseña de AstralMeta cambió',
    });
    await request(servidor).get('/auth/me').set('Cookie', sesion).expect(401);
    await request(servidor)
      .post('/auth/login')
      .send({ email: EMAIL, password: CLAVE })
      .expect(401);
    await request(servidor)
      .post('/auth/login')
      .send({ email: EMAIL, password: CLAVE_NUEVA })
      .expect(200);
  });

  it('a una cuenta sin contraseña le crea una (R24)', async () => {
    const servidor = await crearApp();
    await cuentaVerificada({ password_hash: null });
    const codigo = await pedirCodigo(servidor);

    await restablecer(servidor, { codigo }).expect(204);

    await request(servidor)
      .post('/auth/login')
      .send({ email: EMAIL, password: CLAVE_NUEVA })
      .expect(200);
  });

  it('responde 204 sin esperar a que el aviso termine de enviarse (R36, W1)', async () => {
    const servidor = await crearApp();
    const usuario = await cuentaVerificada();
    const codigo = await pedirCodigo(servidor);
    email.cuelga = true;

    const respuesta = await restablecer(servidor, { codigo }).timeout(
      SIN_ESPERAR_MS,
    );

    expect(respuesta.status).toBe(204);
    expect(usuario.token_version).toBe(2);
  });

  it('responde 204 aunque el aviso no salga', async () => {
    const servidor = await crearApp();
    const usuario = await cuentaVerificada();
    const codigo = await pedirCodigo(servidor);
    email.falla = true;

    const respuesta = await restablecer(servidor, { codigo });

    expect(respuesta.status).toBe(204);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(usuario.token_version).toBe(2);
  });

  it('con una contraseña corta responde 400 sin gastar el intento', async () => {
    const servidor = await crearApp();
    await cuentaVerificada();
    const codigo = await pedirCodigo(servidor);
    const antes = estado();
    const contadores = copia([...redis.contadores]);

    const respuesta = await restablecer(servidor, {
      codigo,
      password: 'corta',
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      statusCode: 400,
      message: 'La contraseña debe tener al menos 12 caracteres',
      error: 'Bad Request',
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(estado()).toEqual(antes);
    expect([...redis.contadores]).toEqual(contadores);
  });

  it.each([
    ['un código incorrecto', 'incorrecto'],
    ['un email sin cuenta', 'sin-cuenta'],
    ['una cuenta admin', 'admin'],
  ])('con %s responde 400 sin cambiar la cuenta', async (_caso, tipo) => {
    const servidor = await crearApp();
    const usuario = await cuentaVerificada();
    const codigo = await pedirCodigo(servidor);
    if (tipo === 'admin') usuario.role = 'admin' as never;
    const usuarios = copia(users.usuarios);

    const respuesta = await restablecer(servidor, {
      codigo:
        tipo === 'incorrecto'
          ? codigo === '000000'
            ? '111111'
            : '000000'
          : codigo,
      ...(tipo === 'sin-cuenta' ? { email: 'nadie@ejemplo.com' } : {}),
    });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual(CODIGO_INCORRECTO);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(users.usuarios).toEqual(usuarios);
    expect(email.enviados).toHaveLength(1);
  });

  it.each([
    ['sin contraseña', { email: EMAIL, codigo: '123456' }],
    ['sin código', { email: EMAIL, password: CLAVE_NUEVA }],
    [
      'un campo de más',
      { email: EMAIL, codigo: '123456', password: CLAVE_NUEVA, role: 'admin' },
    ],
  ])('responde 400 %s', async (_caso, cuerpo) => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/password/reset')
      .send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(JSON.stringify(respuesta.body)).not.toContain(CLAVE_NUEVA);
  });

  it('responde 429 con Retry-After tras 20 intentos rechazados desde la IP (R3)', async () => {
    const servidor = await crearApp();
    const usuario = await cuentaVerificada();
    const codigo = await pedirCodigo(servidor);
    for (let i = 0; i < 20; i++) {
      await restablecer(servidor, {
        codigo,
        email: 'nadie@ejemplo.com',
      }).expect(400);
    }
    const antes = estado();

    const respuesta = await restablecer(servidor, { codigo });

    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: DEMASIADOS_INTENTOS,
    });
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(estado()).toEqual(antes);
    expect(usuario.token_version).toBe(1);
  });
});

describe('cupo de envío con Resend caído (B-002, R36)', () => {
  type Caso = {
    nombre: string;
    cuenta: 'verificada' | 'pendiente' | 'ninguna';
  };
  const casos: Caso[] = [
    { nombre: 'con cuenta', cuenta: 'verificada' },
    { nombre: 'con cuenta pendiente', cuenta: 'pendiente' },
    { nombre: 'sin cuenta', cuenta: 'ninguna' },
  ];
  const preparar = async (cuenta: Caso['cuenta']) => {
    if (cuenta === 'verificada') await cuentaVerificada();
    if (cuenta === 'pendiente') {
      await cuentaVerificada({ email_verified_at: null });
    }
  };
  const flujos = [
    {
      nombre: 'POST /auth/password/forgot',
      pedir: olvide,
      respuesta: OLVIDE,
    },
    {
      nombre: 'POST /auth/verify-email/resend',
      pedir: reenviar,
      respuesta: ENVIADO,
    },
  ];

  for (const flujo of flujos) {
    for (const { nombre, cuenta } of casos) {
      it(`${flujo.nombre} ${nombre}: el envío fallido no devuelve el cupo, dos pedidos seguidos dan 202 y 429`, async () => {
        const servidor = await crearApp();
        await preparar(cuenta);
        email.falla = true;

        const primero = await flujo.pedir(servidor);
        await vaciar();
        const segundo = await flujo.pedir(servidor);

        expect(primero.status).toBe(202);
        expect(primero.body).toEqual(flujo.respuesta);
        expect(segundo.status).toBe(429);
        expect(segundo.body).toEqual({ statusCode: 429, message: ESPERA });
        expect(Number(segundo.headers['retry-after'])).toBeGreaterThan(0);
      });
    }
  }
});
