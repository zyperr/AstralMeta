import 'reflect-metadata';
import { RequestMethod, type Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ACEPTA_API_KEY } from './accepts-api-key.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { ES_PUBLICA } from './public.decorator.js';
import { ROLES } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

/** Los GET que no exigen sesión (R15). */
const GET_PUBLICOS = [
  'GET /',
  'GET /auth/username-available',
  'GET /builds/main-stat-options',
  'GET /characters',
  'GET /characters/:id',
  'GET /characters/:id/teams',
  'GET /domains',
  'GET /domains/:id',
  'GET /domains/item-sources',
  'GET /items',
  'GET /items/:id',
  'GET /items/materials',
  'GET /light-cones',
  'GET /light-cones/by-id/:id',
  'GET /progression/exp',
  'GET /relics',
  'GET /relics/affixes',
  'GET /relics/by-id/:id',
  'GET /relics/by-set/:setId',
  'GET /relics/sets',
  'GET /relics/sets/:id',
  'GET /search',
  'GET /search/index',
  'GET /tiers',
];

/** Las únicas rutas que aceptan la API key: los sync que llaman los scripts. */
const CON_API_KEY = [
  'POST /characters/sync',
  'POST /domains/sync',
  'POST /items/sync',
  'POST /light-cones/sync',
  'POST /progression/sync',
  'POST /relics/sync',
  'POST /team-stats/sync',
];

/** Contenido curado y panel: solo con sesión de rol admin. */
const SOLO_SESION_ADMIN = [
  'GET /admin/characters/:id/builds',
  'GET /admin/content-status',
  'PUT /characters/:id/builds',
  'PUT /characters/:id/summary',
  'PUT /tiers/:mode',
];

const LOGIN = 'POST /auth/login';
const LOGOUT = 'POST /auth/logout';

/**
 * Escrituras sin sesión: login, registro con email, contraseña olvidada y
 * Google/Discord (US-24). El inicio para vincular comprueba la sesión adentro.
 */
const ESCRITURAS_PUBLICAS = [
  LOGIN,
  'POST /auth/oauth/:provider/callback',
  'POST /auth/oauth/:provider/start',
  'POST /auth/oauth/complete',
  'POST /auth/password/forgot',
  'POST /auth/password/reset',
  'POST /auth/register',
  'POST /auth/verify-email',
  'POST /auth/verify-email/resend',
];
/** La cuenta del jugador (US-24, T6): exigen sesión, de cualquier rol. */
const ESCRITURAS_DE_LA_CUENTA = [
  'DELETE /account/identities/:provider',
  'DELETE /account/password',
  'PATCH /account/username',
  'POST /account/confirm',
  'POST /account/delete',
  'POST /account/delete/cancel',
  'POST /account/password/codigo',
  'PUT /account/password',
];
/** Los personajes del jugador (US-16): exigen sesión, de cualquier rol. */
const ESCRITURAS_DE_PERSONAJES = [
  'DELETE /game-account',
  'DELETE /player-characters/:characterId',
  'POST /game-account/conflicts/:characterId',
  'POST /game-account/link',
  'POST /game-account/sync',
  'POST /game-account/verify',
  'PUT /player-characters/:characterId',
];
const LECTURAS = ['GET', 'HEAD', 'OPTIONS'];

type Ruta = {
  metodo: string;
  nombre: string;
  publica: boolean;
  roles: string[] | undefined;
  aceptaApiKey: boolean;
};

const controladores = new Set<Type>();
const guardsGlobales: unknown[] = [];
let rutas: Ruta[] = [];

/** Recorre los imports sin instanciar nada: solo lee metadata. */
async function recorrer(entrada: any, vistos = new Set<unknown>()) {
  let modulo = await entrada;
  if (modulo?.forwardRef) modulo = await modulo.forwardRef();
  if (vistos.has(modulo)) return;
  vistos.add(modulo);

  const dinamico = modulo.module ? modulo : undefined;
  const clase = dinamico ? dinamico.module : modulo;
  const declarado = (clave: 'imports' | 'controllers' | 'providers') => [
    ...((Reflect.getMetadata(clave, clase) as any[]) ?? []),
    ...((dinamico?.[clave] as any[]) ?? []),
  ];

  for (const proveedor of declarado('providers')) {
    if (proveedor?.provide === APP_GUARD) {
      guardsGlobales.push(proveedor.useClass ?? proveedor);
    }
  }
  for (const controlador of declarado('controllers')) {
    controladores.add(controlador);
  }
  for (const importado of declarado('imports')) {
    await recorrer(importado, vistos);
  }
}

const comoLista = (ruta: string | string[] | undefined) =>
  Array.isArray(ruta) ? ruta : [ruta ?? ''];

const unir = (...partes: string[]) =>
  `/${partes
    .flatMap((parte) => parte.split('/'))
    .filter(Boolean)
    .join('/')}`;

function rutasDe(controlador: Type): Ruta[] {
  const encontradas: Ruta[] = [];
  const nombres = new Set<string>();
  for (
    let prototipo = controlador.prototype;
    prototipo && prototipo !== Object.prototype;
    prototipo = Object.getPrototypeOf(prototipo)
  ) {
    for (const nombre of Object.getOwnPropertyNames(prototipo)) {
      const handler = Object.getOwnPropertyDescriptor(prototipo, nombre)?.value;
      if (typeof handler !== 'function' || nombres.has(nombre)) continue;
      nombres.add(nombre);

      const numero = Reflect.getMetadata('method', handler);
      if (numero === undefined) continue;
      const metodo = RequestMethod[numero];

      for (const base of comoLista(Reflect.getMetadata('path', controlador))) {
        for (const fin of comoLista(Reflect.getMetadata('path', handler))) {
          encontradas.push({
            metodo,
            nombre: `${metodo} ${unir(base, fin)}`,
            publica: Reflect.getMetadata(ES_PUBLICA, handler) === true,
            roles:
              Reflect.getMetadata(ROLES, handler) ??
              Reflect.getMetadata(ROLES, controlador),
            aceptaApiKey: Reflect.getMetadata(ACEPTA_API_KEY, handler) === true,
          });
        }
      }
    }
  }
  return encontradas;
}

beforeAll(async () => {
  // Importar AppModule no debe leer el .env del equipo.
  const forRoot = vi
    .spyOn(ConfigModule, 'forRoot')
    .mockResolvedValue({ module: ConfigModule });
  const { AppModule } = await import('../app.module.js');
  expect(forRoot).toHaveBeenCalled();

  await recorrer(AppModule);
  rutas = [...controladores].flatMap(rutasDe);
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('rutas registradas en AppModule', () => {
  it('el recorrido encuentra controladores y rutas', () => {
    expect(controladores.size).toBeGreaterThanOrEqual(11);
    expect(rutas.length).toBeGreaterThan(GET_PUBLICOS.length);
    expect(rutas.map((r) => r.nombre)).toEqual(
      expect.arrayContaining([LOGIN, LOGOUT, 'GET /auth/me']),
    );
  });

  it('solo el login, el registro, la contraseña olvidada y OAuth pueden escribir sin sesión', () => {
    const escriturasPublicas = rutas
      .filter((r) => !LECTURAS.includes(r.metodo) && r.publica)
      .map((r) => r.nombre)
      .sort();

    expect(escriturasPublicas).toEqual([...ESCRITURAS_PUBLICAS].sort());
  });

  it('toda escritura salvo login, registro, logout y la cuenta exige el rol admin', () => {
    const sinAdmin = rutas
      .filter((r) => !LECTURAS.includes(r.metodo))
      .filter((r) => !ESCRITURAS_PUBLICAS.includes(r.nombre))
      .filter((r) => !ESCRITURAS_DE_LA_CUENTA.includes(r.nombre))
      .filter((r) => !ESCRITURAS_DE_PERSONAJES.includes(r.nombre))
      .filter((r) => r.nombre !== LOGOUT)
      .filter((r) => r.roles?.join() !== 'admin')
      .map((r) => r.nombre);

    expect(sinAdmin).toEqual([]);
  });

  it('la cuenta exige sesión de cualquier rol, sin API key', () => {
    const cuenta = rutas.filter((r) =>
      r.nombre.split(' ')[1].startsWith('/account'),
    );

    expect(
      cuenta
        .filter((r) => !LECTURAS.includes(r.metodo))
        .map((r) => r.nombre)
        .sort(),
    ).toEqual([...ESCRITURAS_DE_LA_CUENTA].sort());
    expect(cuenta.map((r) => r.nombre)).toContain('GET /account');
    for (const ruta of cuenta) {
      expect(ruta).toMatchObject({
        publica: false,
        roles: undefined,
        aceptaApiKey: false,
      });
    }
  });

  it('los personajes del jugador exigen sesión de cualquier rol, sin API key', () => {
    const propias = rutas.filter((r) => {
      const ruta = r.nombre.split(' ')[1];
      return (
        ruta.startsWith('/game-account') ||
        ruta.startsWith('/player-characters')
      );
    });

    expect(
      propias
        .filter((r) => !LECTURAS.includes(r.metodo))
        .map((r) => r.nombre)
        .sort(),
    ).toEqual([...ESCRITURAS_DE_PERSONAJES].sort());
    expect(propias.map((r) => r.nombre)).toEqual(
      expect.arrayContaining(['GET /game-account', 'GET /player-characters']),
    );
    for (const ruta of propias) {
      expect(ruta).toMatchObject({
        publica: false,
        roles: undefined,
        aceptaApiKey: false,
      });
    }
  });

  it('solo los sync aceptan la API key', () => {
    const conClave = rutas
      .filter((r) => r.aceptaApiKey)
      .map((r) => r.nombre)
      .sort();

    expect(conClave).toEqual([...CON_API_KEY].sort());
  });

  it('el contenido curado y el panel exigen sesión de admin', () => {
    const soloSesion = rutas
      .filter((r) => r.roles?.join() === 'admin')
      .filter((r) => !r.aceptaApiKey && !r.publica)
      .map((r) => r.nombre)
      .sort();

    expect(soloSesion).toEqual([...SOLO_SESION_ADMIN].sort());
  });

  it('los GET públicos son exactamente los de la lista', () => {
    const publicos = rutas
      .filter((r) => r.metodo === 'GET' && r.publica)
      .map((r) => r.nombre)
      .sort();

    expect(publicos).toEqual([...GET_PUBLICOS].sort());
  });

  it('los guards globales son JwtAuthGuard y RolesGuard, en ese orden', () => {
    expect(guardsGlobales).toEqual([JwtAuthGuard, RolesGuard]);
  });
});
