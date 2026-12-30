import { createHmac, randomUUID } from 'node:crypto';
import {
  Controller,
  Get,
  Logger,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { configurarApp } from '../app.setup.js';
import { createValidationPipe } from '../common/validation.js';
import { RedisService } from '../redis/redis.service.js';
import { PasswordService } from '../users/password.service.js';
import type { UserRole } from '../users/user.constants.js';
import { UsersModule } from '../users/users.module.js';
import { UsersService } from '../users/users.service.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';
import { AdminOnly } from './admin-only.decorator.js';
import { AdminOrApiKey } from './admin-or-api-key.decorator.js';
import { AuthModule } from './auth.module.js';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';

const SECRETO = 's'.repeat(32);
const CLAVE = 'una-clave-larga-de-prueba';
const API_KEY = 'clave-de-api';
const CREDENCIALES = {
  statusCode: 401,
  message: 'Email o contraseña incorrectos',
  error: 'Unauthorized',
};

type Usuario = {
  id: string;
  email: string;
  password_hash: string;
  username: string | null;
  email_verified_at: Date | null;
  role: UserRole;
  is_active: boolean;
  token_version: number;
};

const fallo = () =>
  Promise.reject(
    Object.assign(new Error('sin conexión'), { code: 'ECONNREFUSED' }),
  );

class UsuariosEnMemoria {
  usuarios: Usuario[] = [];
  caido = false;

  async findByEmailWithPassword(email: string) {
    if (this.caido) return fallo();
    const buscado = normalizeEmail(email);
    return this.usuarios.find((u) => u.email === buscado) ?? null;
  }

  async findSessionState(id: string) {
    if (this.caido) return fallo();
    return this.usuarios.find((u) => u.id === id) ?? null;
  }

  async recordLogin() {
    if (this.caido) return fallo();
  }
}

class RedisEnMemoria {
  claves = new Map<string, number>();
  caido = false;

  async existe(clave: string) {
    if (this.caido) return fallo();
    return this.claves.has(clave);
  }

  async guardarConVencimiento(clave: string, _valor: string, segundos: number) {
    if (this.caido) return fallo();
    this.claves.set(clave, segundos);
  }

  // Sin Lua: el limitador usa su respaldo en memoria.
  evaluar() {
    return fallo();
  }
}

@Controller('prueba')
class PruebaController {
  @Public()
  @Get('publica')
  publica() {
    return { ok: true };
  }

  @AdminOnly()
  @Post('admin')
  admin() {
    return { ok: true };
  }

  @AdminOrApiKey()
  @Post('sync')
  sync() {
    return { ok: true };
  }

  @Roles('admin')
  @Post('solo-sesion')
  soloSesion() {
    return { ok: true };
  }

  @Public()
  @Roles('admin')
  @Get('publica-con-rol')
  publicaConRol() {
    return { ok: true };
  }
}

let users: UsuariosEnMemoria;
let redis: RedisEnMemoria;
let app: INestApplication | undefined;
let warn: ReturnType<typeof vi.spyOn>;
let hashClave: string;

async function crearApp(env: Record<string, string> = {}) {
  const variables = {
    NODE_ENV: 'test',
    JWT_SECRET: SECRETO,
    ADMIN_API_KEY: API_KEY,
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
    ],
    controllers: [PruebaController],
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
    .compile();

  app = modulo.createNestApplication({ logger: false });
  configurarApp(app);
  await app.init();
  return app.getHttpServer();
}

type Servidor = Awaited<ReturnType<typeof crearApp>>;

const entrar = (
  servidor: Servidor,
  email = 'admin@ejemplo.com',
  password = CLAVE,
) => request(servidor).post('/auth/login').send({ email, password });

function cookieDe(respuesta: request.Response): string {
  const cookies = respuesta.headers['set-cookie'] as unknown as string[];
  expect(cookies).toHaveLength(1);
  return cookies[0];
}

const par = (setCookie: string) => setCookie.split(';')[0];

async function sesionDe(servidor: Servidor, email?: string) {
  const respuesta = await entrar(servidor, email);
  expect(respuesta.status).toBe(200);
  return par(cookieDe(respuesta));
}

function atributos(setCookie: string) {
  return setCookie
    .split('; ')
    .slice(1)
    .filter((a) => !/^(Expires|Max-Age)=/i.test(a))
    .sort();
}

const usuario = (email: string) =>
  users.usuarios.find((u) => u.email === email)!;

beforeAll(async () => {
  hashClave = await bcrypt.hash(CLAVE, 4);
});

beforeEach(() => {
  users = new UsuariosEnMemoria();
  redis = new RedisEnMemoria();
  users.usuarios = (['admin', 'user'] as const).map((role) => ({
    id: randomUUID(),
    email: `${role}@ejemplo.com`,
    password_hash: hashClave,
    // Un admin anterior a la US-24 todavía no tiene nombre de usuario.
    username: role === 'admin' ? null : 'jugador',
    email_verified_at: new Date('2026-01-01T00:00:00Z'),
    role,
    is_active: true,
    token_version: 1,
  }));
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /auth/login', () => {
  it('responde 200 con id, email y rol, y el token solo en la cookie', async () => {
    const servidor = await crearApp();

    const respuesta = await entrar(servidor, '  Admin@Ejemplo.COM ');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      id: usuario('admin@ejemplo.com').id,
      email: 'admin@ejemplo.com',
      role: 'admin',
      username: null,
      borradoProgramadoPara: null,
    });
    const cookie = cookieDe(respuesta);
    expect(cookie).toMatch(/^access_token=[\w-]+\.[\w-]+\.[\w-]+;/);
    expect(atributos(cookie)).toEqual([
      'HttpOnly',
      'Path=/',
      'SameSite=Strict',
    ]);
    expect(cookie).toContain('Max-Age=28800;');
  });

  it('da el mismo 401 y compara con bcrypt en los tres casos', async () => {
    const servidor = await crearApp();
    usuario('user@ejemplo.com').is_active = false;
    const comparar = vi.spyOn(bcrypt, 'compare');

    const respuestas = [
      await entrar(servidor, 'nadie@ejemplo.com'),
      await entrar(servidor, 'admin@ejemplo.com', 'otra-clave'),
      await entrar(servidor, 'user@ejemplo.com'),
    ];

    for (const respuesta of respuestas) {
      expect(respuesta.status).toBe(401);
      expect(respuesta.body).toEqual(CREDENCIALES);
      expect(respuesta.headers['set-cookie']).toBeUndefined();
    }
    expect(comparar).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['sin cuerpo', undefined],
    ['un arreglo', []],
    ['un email inválido', { email: 'no-es-email', password: CLAVE }],
    ['un email numérico', { email: 5, password: CLAVE }],
    [
      'un email demasiado largo',
      { email: `${'a'.repeat(250)}@b.com`, password: CLAVE },
    ],
    ['sin contraseña', { email: 'admin@ejemplo.com' }],
    ['la contraseña vacía', { email: 'admin@ejemplo.com', password: '' }],
    [
      'la contraseña numérica',
      { email: 'admin@ejemplo.com', password: 123456 },
    ],
    [
      'una contraseña enorme',
      { email: 'admin@ejemplo.com', password: 'z'.repeat(257) },
    ],
    [
      'un campo de más',
      { email: 'admin@ejemplo.com', password: CLAVE, role: 'admin' },
    ],
  ])('responde 400 con %s', async (_caso, cuerpo) => {
    const servidor = await crearApp();
    const comparar = vi.spyOn(bcrypt, 'compare');

    const respuesta = await request(servidor).post('/auth/login').send(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(comparar).not.toHaveBeenCalled();
    expect(JSON.stringify(respuesta.body)).not.toContain(CLAVE);
    expect(JSON.stringify(respuesta.body)).not.toContain('zzzz');
  });

  it.each([
    ['user@ejemplo.com', true, 'Max-Age=2592000;'],
    ['user@ejemplo.com', false, 'Max-Age=28800;'],
    ['admin@ejemplo.com', true, 'Max-Age=28800;'],
  ])(
    '%s con recordar=%s recibe la cookie con %s (R20, R38)',
    async (email, recordar, maxAge) => {
      const servidor = await crearApp();

      const respuesta = await request(servidor)
        .post('/auth/login')
        .send({ email, password: CLAVE, recordar });

      expect(respuesta.status).toBe(200);
      expect(cookieDe(respuesta)).toContain(maxAge);
    },
  );

  it('responde 400 si recordar no es booleano', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/login')
      .send({ email: 'user@ejemplo.com', password: CLAVE, recordar: 'si' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toEqual([
      'recordar debe ser verdadero o falso',
    ]);
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });

  it('una cuenta sin verificar recibe 403 solo con la contraseña correcta (R5)', async () => {
    const servidor = await crearApp();
    usuario('user@ejemplo.com').email_verified_at = null;

    const correcta = await entrar(servidor, 'user@ejemplo.com');
    const incorrecta = await entrar(servidor, 'user@ejemplo.com', 'otra-clave');

    expect(correcta.status).toBe(403);
    expect(correcta.body).toEqual({
      message: 'Tenés que verificar tu email antes de ingresar.',
      codigo: 'email_no_verificado',
    });
    expect(correcta.headers['set-cookie']).toBeUndefined();
    expect(incorrecta.status).toBe(401);
    expect(incorrecta.body).toEqual(CREDENCIALES);
  });

  it('no aplica el mínimo de 12 ni recorta la contraseña', async () => {
    const servidor = await crearApp();
    usuario('admin@ejemplo.com').password_hash = await bcrypt.hash(' abc ', 4);

    expect((await entrar(servidor, 'admin@ejemplo.com', ' abc ')).status).toBe(
      200,
    );
  });

  it.each([
    ['sin JWT_SECRET', ''],
    ['con un JWT_SECRET corto', 'corto'],
  ])('%s responde 503 sin gastar bcrypt', async (_caso, secreto) => {
    const servidor = await crearApp({ JWT_SECRET: secreto });
    const comparar = vi.spyOn(bcrypt, 'compare');

    const respuesta = await entrar(servidor);

    expect(respuesta.status).toBe(503);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(comparar).not.toHaveBeenCalled();
    expect((await request(servidor).get('/prueba/publica')).status).toBe(200);
  });

  it('responde 503 sin cookie si la base está caída', async () => {
    const servidor = await crearApp();
    users.caido = true;

    const respuesta = await entrar(servidor);

    expect(respuesta.status).toBe(503);
    expect(respuesta.body.message).toBe(
      'El servicio no está disponible. Probá de nuevo en unos minutos.',
    );
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(respuesta.body)).not.toMatch(/postgres|redis|base/i);
  });

  it('entra aunque Redis esté caído: el límite usa la memoria', async () => {
    const servidor = await crearApp();
    redis.caido = true;

    expect((await entrar(servidor)).status).toBe(200);
  });
});

describe('límite de intentos de login', () => {
  beforeEach(() => {
    // Al principio de una ventana, para que no cambie a mitad del test.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Math.ceil(Date.now() / 60_000) * 60_000);
  });

  it('responde 429 con Retry-After sin ejecutar bcrypt', async () => {
    const servidor = await crearApp();
    const comparar = vi.spyOn(bcrypt, 'compare');
    for (let i = 0; i < 5; i++) {
      await entrar(servidor, 'admin@ejemplo.com', 'mala').expect(401);
    }

    const respuesta = await entrar(servidor);

    expect(respuesta.status).toBe(429);
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(comparar).toHaveBeenCalledTimes(5);
  });

  const intento = (servidor: Servidor, ip: string, secreto: string) =>
    request(servidor)
      .post('/auth/login')
      .set('x-web-proxy-secret', secreto)
      .set('x-client-ip', ip)
      .send({});

  it('con el secreto válido cada x-client-ip tiene su contador', async () => {
    const servidor = await crearApp({ WEB_PROXY_SECRET: 'secreto-proxy' });
    for (let i = 0; i < 25; i++) {
      await intento(servidor, '203.0.113.1', 'secreto-proxy').expect(400);
    }

    await intento(servidor, '203.0.113.1', 'secreto-proxy').expect(429);
    await intento(servidor, '203.0.113.2', 'secreto-proxy').expect(400);
  });

  it.each([
    ['sin secreto configurado', '', 'secreto-proxy'],
    ['con un secreto incorrecto', 'secreto-proxy', 'otro'],
  ])('%s ignora x-client-ip', async (_caso, configurado, enviado) => {
    const servidor = await crearApp({ WEB_PROXY_SECRET: configurado });
    for (let i = 0; i < 25; i++) {
      await intento(servidor, `203.0.113.${i}`, enviado).expect(400);
    }

    await intento(servidor, '203.0.113.99', enviado).expect(429);
  });
});

describe('GET /auth/me', () => {
  it('devuelve el usuario con su rol actual', async () => {
    const servidor = await crearApp();
    const cookie = await sesionDe(servidor);
    usuario('admin@ejemplo.com').role = 'user';

    const respuesta = await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      id: usuario('admin@ejemplo.com').id,
      email: 'admin@ejemplo.com',
      role: 'user',
      username: null,
      borradoProgramadoPara: null,
    });
  });

  it('las rutas del panel tampoco se guardan en caché', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor).get('/admin/content-status');

    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it('sin cookie responde 401 "No autenticado"', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor).get('/auth/me');

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.message).toBe('No autenticado');
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it.each(['access_token=basura', 'access_token=j%3A%7B%22a%22%3A1%7D'])(
    'con %s responde 401',
    async (cookie) => {
      const servidor = await crearApp();

      const respuesta = await request(servidor)
        .get('/auth/me')
        .set('Cookie', cookie);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.message).toBe('Sesión inválida o expirada');
    },
  );

  it('no acepta la API key', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .get('/auth/me')
      .set('x-api-key', API_KEY);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.message).toBe('No autenticado');
  });

  it.each([
    ['eliminado', () => (users.usuarios = [])],
    ['desactivado', () => (usuario('admin@ejemplo.com').is_active = false)],
    ['con otra versión', () => usuario('admin@ejemplo.com').token_version++],
  ])('rechaza la sesión de un usuario %s', async (_caso, cambiar) => {
    const servidor = await crearApp();
    const cookie = await sesionDe(servidor);
    cambiar();

    const respuesta = await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.message).toBe('Sesión inválida o expirada');
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const servidor = await crearApp();
    const [cabecera, cuerpo] = (await sesionDe(servidor))
      .replace('access_token=', '')
      .split('.');
    const firma = createHmac('sha256', 'x'.repeat(32))
      .update(`${cabecera}.${cuerpo}`)
      .digest('base64url');

    await request(servidor)
      .get('/auth/me')
      .set('Cookie', `access_token=${cabecera}.${cuerpo}.${firma}`)
      .expect(401);
  });

  it.each(['redis', 'base'])('con %s caído responde 503', async (cual) => {
    const servidor = await crearApp();
    const cookie = await sesionDe(servidor);
    if (cual === 'redis') redis.caido = true;
    else users.caido = true;

    const respuesta = await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(503);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect((await request(servidor).get('/prueba/publica')).status).toBe(200);
  });
});

describe('POST /auth/logout', () => {
  it('anula el token con el TTL que le queda y borra la cookie', async () => {
    const servidor = await crearApp();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Math.ceil(Date.now() / 1000) * 1000);
    const cookie = await sesionDe(servidor);
    const otra = await sesionDe(servidor);
    vi.setSystemTime(Date.now() + 100_000);

    const respuesta = await request(servidor)
      .post('/auth/logout')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(204);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(cookieDe(respuesta)).toMatch(/^access_token=;/);
    expect([...redis.claves]).toEqual([
      [expect.stringMatching(/^auth:deny:[0-9a-f-]{36}$/), 28_700],
    ]);
    await request(servidor).get('/auth/me').set('Cookie', cookie).expect(401);
    await request(servidor).get('/auth/me').set('Cookie', otra).expect(200);
  });

  it('sin sesión responde 401', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor).post('/auth/logout');

    expect(respuesta.status).toBe(401);
    expect(redis.claves.size).toBe(0);
  });

  it('si Redis no guarda responde 503 y no borra la cookie', async () => {
    const servidor = await crearApp();
    const cookie = await sesionDe(servidor);
    vi.spyOn(redis, 'guardarConVencimiento').mockImplementation(fallo);

    const respuesta = await request(servidor)
      .post('/auth/logout')
      .set('Cookie', cookie);

    expect(respuesta.status).toBe(503);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  });
});

describe('cookie de sesión', () => {
  it.each([
    ['development', ['HttpOnly', 'Path=/', 'SameSite=Strict']],
    ['production', ['HttpOnly', 'Path=/', 'SameSite=Strict', 'Secure']],
  ])(
    'en %s login y logout usan los mismos atributos',
    async (entorno, esperados) => {
      const servidor = await crearApp({ NODE_ENV: entorno });

      const login = cookieDe(await entrar(servidor));
      const logout = cookieDe(
        await request(servidor).post('/auth/logout').set('Cookie', par(login)),
      );

      expect(atributos(login)).toEqual(esperados);
      expect(atributos(logout)).toEqual(esperados);
      expect(`${login}${logout}`).not.toMatch(/Domain=/i);
      expect(logout).toContain('Expires=Thu, 01 Jan 1970');
    },
  );
});

describe('permisos', () => {
  const escribir = (servidor: Servidor, ruta = '/prueba/admin') =>
    request(servidor).post(ruta);

  it.each(['/prueba/admin', '/prueba/sync'])(
    'en %s un usuario común recibe 403 y el admin pasa',
    async (ruta) => {
      const servidor = await crearApp();

      const comun = await escribir(servidor, ruta).set(
        'Cookie',
        await sesionDe(servidor, 'user@ejemplo.com'),
      );
      const admin = await escribir(servidor, ruta).set(
        'Cookie',
        await sesionDe(servidor),
      );

      expect(comun.status).toBe(403);
      expect(comun.body.message).toBe('No tienes permisos para esta acción');
      expect(admin.status).toBe(201);
    },
  );

  it('sin credenciales responde 401', async () => {
    const servidor = await crearApp();

    await escribir(servidor).expect(401);
    await escribir(servidor, '/prueba/sync').expect(401);
  });

  it('la API key válida pasa sin base ni Redis', async () => {
    const servidor = await crearApp({ JWT_SECRET: '' });
    users.caido = true;
    redis.caido = true;

    await escribir(servidor, '/prueba/sync')
      .set('x-api-key', API_KEY)
      .expect(201);
  });

  it.each(['mala', ''])('la API key %j responde 401', async (clave) => {
    const servidor = await crearApp();

    await escribir(servidor, '/prueba/sync')
      .set('x-api-key', clave)
      .expect(401);
  });

  it('una API key inválida no cae en la cookie de admin', async () => {
    const servidor = await crearApp();
    const cookie = await sesionDe(servidor);

    await escribir(servidor, '/prueba/sync')
      .set('Cookie', cookie)
      .set('x-api-key', 'mala')
      .expect(401);
  });

  it('la API key no sirve en una ruta que solo admite sesión', async () => {
    const servidor = await crearApp();

    await escribir(servidor, '/prueba/solo-sesion')
      .set('x-api-key', API_KEY)
      .expect(401);
    await escribir(servidor, '/prueba/solo-sesion')
      .set('Cookie', await sesionDe(servidor))
      .set('x-api-key', 'mala')
      .expect(201);
  });

  it('una ruta pública con rol rechaza', async () => {
    const servidor = await crearApp();

    await request(servidor).get('/prueba/publica-con-rol').expect(403);
  });

  it('las rutas públicas no consultan Redis ni la base', async () => {
    const servidor = await crearApp();
    const existe = vi.spyOn(redis, 'existe');
    const estado = vi.spyOn(users, 'findSessionState');

    const respuesta = await request(servidor)
      .get('/prueba/publica')
      .set('Cookie', 'access_token=basura');

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBeUndefined();
    expect(existe).not.toHaveBeenCalled();
    expect(estado).not.toHaveBeenCalled();
  });
});

describe('contenido solo con sesión de admin', () => {
  const escribir = (servidor: Servidor) =>
    request(servidor).post('/prueba/admin');

  it('la API key válida sin cookie responde 401', async () => {
    const servidor = await crearApp();

    await escribir(servidor).set('x-api-key', API_KEY).expect(401);
  });

  it.each([
    ['admin@ejemplo.com', 201],
    ['user@ejemplo.com', 403],
  ])('con la API key y la cookie de %s responde %i', async (email, estado) => {
    const servidor = await crearApp();

    await escribir(servidor)
      .set('x-api-key', API_KEY)
      .set('Cookie', await sesionDe(servidor, email))
      .expect(estado);
  });
});

describe('Cache-Control en /auth', () => {
  it('también en el JSON malformado', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(respuesta.status).toBe(400);
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });

  it('también en el 404', async () => {
    const servidor = await crearApp();

    const respuesta = await request(servidor).get('/auth/no-existe');

    expect(respuesta.status).toBe(404);
    expect(respuesta.headers['cache-control']).toBe('no-store');
  });
});

describe('aviso de WEB_PROXY_SECRET', () => {
  const avisos = () =>
    warn.mock.calls
      .map(([mensaje]: unknown[]) => String(mensaje))
      .filter((mensaje: string) => mensaje.includes('WEB_PROXY_SECRET'));

  it.each(['', '   '])(
    'en producción sin la variable avisa (%j)',
    async (valor) => {
      await crearApp({ NODE_ENV: 'production', WEB_PROXY_SECRET: valor });

      expect(avisos()).toHaveLength(1);
      expect(JSON.stringify(warn.mock.calls)).not.toContain(SECRETO);
      expect(JSON.stringify(warn.mock.calls)).not.toContain(API_KEY);
    },
  );

  it.each([
    ['production', 'secreto-proxy'],
    ['development', ''],
  ])('en %s con %j no avisa', async (entorno, valor) => {
    await crearApp({ NODE_ENV: entorno, WEB_PROXY_SECRET: valor });

    expect(avisos()).toHaveLength(0);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secreto-proxy');
  });
});
