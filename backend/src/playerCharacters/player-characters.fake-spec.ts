/**
 * Dobles en memoria y entorno HTTP para los tests de los personajes del
 * jugador. El sufijo `-spec.ts` lo deja fuera del build y de los tests.
 */
import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { AuthModule } from '../auth/auth.module.js';
import { configurarApp } from '../app.setup.js';
import { createValidationPipe } from '../common/validation.js';
import { EmailService } from '../email/email.service.js';
import { EnkaClient } from '../enka/enka.client.js';
import { EnkaError } from '../enka/enka.errors.js';
import type {
  EnkaCharacter,
  EnkaRelic,
  EnkaShowcase,
} from '../enka/enka.types.js';
import { RedisOAuthEnMemoria } from '../oauth/oauth.fake-spec.js';
import { RedisService } from '../redis/redis.service.js';
import {
  CodigosEnMemoria,
  EmailFalso,
  fallo,
} from '../registro/en-memoria.fake-spec.js';
import { EmailCode } from '../users/email-code.entity.js';
import { PasswordService } from '../users/password.service.js';
import { UsersModule } from '../users/users.module.js';
import { UsersService } from '../users/users.service.js';
import { UsuariosCuentaEnMemoria } from '../cuenta/cuenta.fake-spec.js';
import {
  claveAfijo,
  CatalogoJuego,
  type CatalogoDatos,
} from './catalogo-juego.js';
import { GameAccount } from './game-account.entity.js';
import { PlayerCharacter } from './player-character.entity.js';
import { PlayerCharactersModule } from './player-characters.module.js';
import {
  CuentaDuplicadaError,
  PlayerCharactersRepo,
  type CuentaConDueno,
  type CuentaJuego,
  type PersonajeGuardado,
  type RepoTx,
} from './player-characters.repo.js';
import { PlayerRelic } from './player-relic.entity.js';

export const CLAVE = 'Una-clave-larga-de-prueba1';
export const AHORA = new Date('2027-01-10T12:00:00.000Z');
export const UID = '700000001';
export const UID_B = '700000002';

/** Como PostgreSQL: las transacciones se serializan y, si fallan, no queda nada. */
export class RepoEnMemoria extends PlayerCharactersRepo {
  cuentas: CuentaJuego[] = [];
  personajesGuardados: PersonajeGuardado[] = [];
  caido = false;
  /** Los bloqueos que tomó cada transacción, en orden (`uid`, `cuenta`, `personajes`). */
  transacciones: string[][] = [];
  private cola: Promise<unknown> = Promise.resolve();

  constructor(private readonly emailDe: (userId: string) => string) {
    super();
  }

  estado() {
    return structuredClone({
      cuentas: this.cuentas,
      personajes: this.personajesGuardados,
    });
  }

  transaccion<T>(trabajo: (tx: RepoTx) => Promise<T>): Promise<T> {
    const corrida = this.cola.then(async () => {
      if (this.caido) return fallo();
      const antes = this.estado();
      const bloqueos: string[] = [];
      this.transacciones.push(bloqueos);
      try {
        return await trabajo(this.tx(bloqueos));
      } catch (error) {
        this.cuentas = antes.cuentas;
        this.personajesGuardados = antes.personajes;
        throw error;
      }
    });
    this.cola = corrida.catch(() => undefined);
    return corrida;
  }

  async cuenta(userId: string) {
    if (this.caido) return fallo();
    return structuredClone(
      this.cuentas.find((c) => c.user_id === userId) ?? null,
    );
  }

  async personajes(userId: string) {
    if (this.caido) return fallo();
    return structuredClone(
      this.personajesGuardados
        .filter((p) => p.user_id === userId)
        .sort(
          (a, b) =>
            b.updated_at.getTime() - a.updated_at.getTime() ||
            a.character_id - b.character_id,
        ),
    );
  }

  async personaje(userId: string, characterId: number) {
    if (this.caido) return fallo();
    return structuredClone(
      this.personajesGuardados.find(
        (p) => p.user_id === userId && p.character_id === characterId,
      ) ?? null,
    );
  }

  /** Siembra un personaje (como lo dejaría T9 o una sincronización). */
  sembrar(
    userId: string,
    source: 'enka' | 'manual',
    datos: Partial<PersonajeGuardado> & { character_id: number },
  ): PersonajeGuardado {
    const { fila } = personajeBase(datos.character_id);
    const guardado: PersonajeGuardado = {
      ...fila,
      id: randomUUID(),
      user_id: userId,
      source,
      created_at: new Date(),
      updated_at: new Date(),
      ...datos,
    };
    this.personajesGuardados.push(guardado);
    return guardado;
  }

  private tx(bloqueos: string[]): RepoTx {
    const escribir = (
      source: 'enka' | 'manual',
      userId: string,
      c: EnkaCharacter,
      ahora: Date,
    ) => {
      const previo = this.personajesGuardados.find(
        (p) => p.user_id === userId && p.character_id === c.character_id,
      );
      const { relics, ...resto } = structuredClone(c);
      const nuevo: PersonajeGuardado = {
        id: previo?.id ?? randomUUID(),
        user_id: userId,
        created_at: previo?.created_at ?? ahora,
        ...resto,
        source,
        updated_at: ahora,
        relics: relics.map((r) => ({
          id: randomUUID(),
          ...r,
          source,
        })),
      };
      this.personajesGuardados = [
        ...this.personajesGuardados.filter((p) => p !== previo),
        nuevo,
      ];
    };
    return {
      bloquearUid: async () => {
        bloqueos.push('uid');
      },
      bloquearPersonajes: async () => {
        bloqueos.push('personajes');
      },
      bloquearCuentaDe: async (userId) => {
        bloqueos.push('cuenta');
        return structuredClone(
          this.cuentas.find((c) => c.user_id === userId) ?? null,
        );
      },
      cuentaPorUid: async (uid): Promise<CuentaConDueno | null> => {
        const cuenta = this.cuentas.find((c) => c.uid === uid);
        return cuenta
          ? { ...structuredClone(cuenta), email: this.emailDe(cuenta.user_id) }
          : null;
      },
      crearCuenta: async (datos) => {
        if (this.cuentas.some((c) => c.user_id === datos.user_id)) {
          throw new CuentaDuplicadaError();
        }
        if (this.cuentas.some((c) => c.uid === datos.uid)) {
          throw new Error('UID repetido: la restricción única lo impide');
        }
        const cuenta = { ...datos, id: randomUUID() };
        this.cuentas.push(cuenta);
        return structuredClone(cuenta);
      },
      actualizarCuenta: async (id, cambios) => {
        Object.assign(
          this.cuentas.find((c) => c.id === id)!,
          cambios,
        );
      },
      borrarCuenta: async (id) => {
        bloqueos.push('borrar-cuenta');
        this.cuentas = this.cuentas.filter((c) => c.id !== id);
      },
      borrarPersonajesEnka: async (userId) => {
        this.personajesGuardados = this.personajesGuardados.filter(
          (p) => !(p.user_id === userId && p.source === 'enka'),
        );
      },
      personaje: async (userId, characterId) =>
        structuredClone(
          this.personajesGuardados.find(
            (p) => p.user_id === userId && p.character_id === characterId,
          ) ?? null,
        ),
      quitarPersonaje: async (userId, characterId) => {
        const antes = this.personajesGuardados.length;
        this.personajesGuardados = this.personajesGuardados.filter(
          (p) => !(p.user_id === userId && p.character_id === characterId),
        );
        return this.personajesGuardados.length < antes;
      },
      reemplazarPorEnka: async (userId, c, ahora) =>
        escribir('enka', userId, c, ahora),
      guardarManual: async (userId, c, ahora) =>
        escribir('manual', userId, c, ahora),
    };
  }
}

/** Catálogo mínimo y conocido; lo que no está aquí "todavía no existe". */
export const CAT = {
  personaje: 1001,
  trazacaminos: 8001,
  desconocido: 9999,
  cono: 20000,
  conoDesconocido: 29999,
  pieza: 61011,
  piezaMano: 61012,
  piezaDesconocida: 69999,
  grupoPrincipal: 1,
  grupoSub: 5,
  setId: 101,
};

export function catalogoFalso(): CatalogoDatos {
  const imagenes = (p: string) => ({
    icon: `${p}-icon`,
    preview: `${p}-preview`,
    portrait: `${p}-portrait`,
  });
  return {
    personajes: new Map([
      [
        CAT.personaje,
        {
          id: CAT.personaje,
          name: 'Marzo 7th',
          rarity: 4,
          path: 'Preservación',
          element: 'Hielo',
          ...imagenes('marzo'),
          alt_icon: null,
          alt_preview: null,
          alt_portrait: null,
        },
      ],
      [
        CAT.trazacaminos,
        {
          id: CAT.trazacaminos,
          name: 'Trazacaminos',
          rarity: 5,
          path: 'Destrucción',
          element: 'Físico',
          ...imagenes('hombre'),
          alt_icon: 'mujer-icon',
          alt_preview: 'mujer-preview',
          alt_portrait: 'mujer-portrait',
        },
      ],
    ]),
    conos: new Map([
      [
        CAT.cono,
        {
          id: CAT.cono,
          name: 'Cono de prueba',
          rarity: 5,
          path: 'Preservación',
          icon: 'cono-icon',
          preview: 'cono-preview',
          portrait: 'cono-portrait',
        },
      ],
    ]),
    reliquias: new Map([
      [
        CAT.pieza,
        {
          id: CAT.pieza,
          setId: CAT.setId,
          name: 'Casco de prueba',
          rarity: 5,
          type: 'HEAD',
          maxLevel: 15,
          mainAffixId: CAT.grupoPrincipal,
          subAffixId: CAT.grupoSub,
          icon: 'pieza-icon',
        },
      ],
      [
        CAT.piezaMano,
        {
          id: CAT.piezaMano,
          setId: CAT.setId,
          name: 'Guante de prueba',
          rarity: 5,
          type: 'HAND',
          maxLevel: 15,
          mainAffixId: CAT.grupoPrincipal,
          subAffixId: CAT.grupoSub,
          icon: 'pieza-mano-icon',
        },
      ],
    ]),
    sets: new Map([
      [
        CAT.setId,
        {
          id: CAT.setId,
          name: 'Set de prueba',
          icon: 'set-icon',
          is_planar: false,
        },
      ],
    ]),
    principales: new Map([
      [
        claveAfijo(CAT.grupoPrincipal, 1),
        {
          group_id: CAT.grupoPrincipal,
          affix_id: 1,
          property: 'HPDelta',
          name: 'PV',
          is_percent: false,
          base: 100,
          step: 10,
        },
      ],
    ]),
    substats: new Map([
      [
        claveAfijo(CAT.grupoSub, 3),
        {
          group_id: CAT.grupoSub,
          affix_id: 3,
          property: 'AttackAddedRatio',
          name: 'ATQ',
          is_percent: true,
          base: 0.03,
          step: 0.005,
          step_num: 2,
        },
      ],
      [
        claveAfijo(CAT.grupoSub, 7),
        {
          group_id: CAT.grupoSub,
          affix_id: 7,
          property: 'SpeedDelta',
          name: 'VEL',
          is_percent: false,
          base: 2,
          step: 0.3,
          step_num: 2,
        },
      ],
    ]),
    // El árbol del personaje 1001: una traza inicial, una de ascensión 2 y una con previa.
    arboles: new Map([
      [
        CAT.personaje,
        [
          {
            id: 1001001,
            max_level: 6,
            pre_points: [],
            levels: [0, 2, 3, 4, 5, 6].map((promotion) => ({
              level: 0,
              promotion,
            })),
          },
          {
            id: 1001101,
            max_level: 1,
            pre_points: [],
            levels: [{ level: 0, promotion: 2 }],
          },
          {
            id: 1001201,
            max_level: 1,
            pre_points: [1001101],
            levels: [{ level: 0, promotion: 3 }],
          },
        ],
      ],
      [
        CAT.trazacaminos,
        [
          {
            id: 8001001,
            max_level: 6,
            pre_points: [],
            levels: [{ level: 0, promotion: 0 }],
          },
        ],
      ],
    ]),
  };
}

export class CatalogoEnMemoria extends CatalogoJuego {
  datos = catalogoFalso();
  caido = false;
  async cargar(): Promise<CatalogoDatos> {
    if (this.caido) return fallo();
    return this.datos;
  }
}

export const reliquiaEnka = (
  slot: EnkaRelic['slot'] = 'HEAD',
  extra: Partial<EnkaRelic> = {},
): EnkaRelic => ({
  slot,
  relic_id: CAT.pieza,
  level: 15,
  main_affix_id: 1,
  sub_affixes: [
    { affix_id: 3, count: 2, steps: 3 },
    { affix_id: 7, count: 1, steps: 2 },
  ],
  ...extra,
});

export const personajeEnka = (
  characterId: number = CAT.personaje,
  extra: Partial<EnkaCharacter> = {},
): EnkaCharacter => ({
  character_id: characterId,
  variant_id: characterId,
  level: 80,
  promotion: 6,
  eidolon: 2,
  enhanced_id: null,
  traces: [{ point_id: 1001001, level: 1 }],
  light_cone_id: CAT.cono,
  light_cone_level: 80,
  light_cone_promotion: 6,
  light_cone_superimposition: 1,
  relics: [reliquiaEnka('HEAD')],
  ...extra,
});

/** Una fila guardada equivalente a `personajeEnka`, para sembrar. */
function personajeBase(characterId: number) {
  const { relics, ...resto } = personajeEnka(characterId);
  const fila: PersonajeGuardado = {
    id: randomUUID(),
    user_id: '',
    source: 'manual',
    created_at: new Date(),
    updated_at: new Date(),
    ...resto,
    relics: relics.map((r) => ({
      id: randomUUID(),
      ...r,
      source: 'manual' as const,
    })),
  };
  return { fila };
}

export const showcaseEnka = (
  uid: string,
  extra: Partial<EnkaShowcase> = {},
): EnkaShowcase => ({
  uid,
  apodo: 'Jugador de prueba',
  nivel: 70,
  firma: null,
  ttlSegundos: 60,
  mostrados: true,
  personajes: [personajeEnka()],
  ...extra,
});

/** Enka falso: nunca sale a la red. */
export class EnkaFalso {
  respuestas = new Map<string, EnkaShowcase | Error>();
  llamadas: string[] = [];
  /** Si existe, cada consulta espera a que se resuelva. */
  puerta?: Promise<void>;

  async showcase(uid: string): Promise<EnkaShowcase> {
    this.llamadas.push(uid);
    if (this.puerta) await this.puerta;
    const respuesta = this.respuestas.get(uid);
    if (!respuesta) throw new EnkaError('no_encontrado', 404);
    if (respuesta instanceof Error) throw respuesta;
    return structuredClone(respuesta);
  }

  /** Cierra la puerta y devuelve la función que la abre. */
  cerrarPuerta(): () => void {
    let abrir!: () => void;
    this.puerta = new Promise<void>((resolve) => (abrir = resolve));
    return abrir;
  }
}

const hashOriginal = bcrypt.hash.bind(bcrypt);

export type Usuario = { id: string; correo: string; cookie: string };

/** La app Nest con todo en memoria. Cada test crea la suya. */
export class Entorno {
  users = new UsuariosCuentaEnMemoria();
  redis = new RedisOAuthEnMemoria();
  email = new EmailFalso();
  enka = new EnkaFalso();
  catalogo = new CatalogoEnMemoria();
  repo = new RepoEnMemoria(
    (id) => this.users.usuarios.find((u) => u.id === id)!.email,
  );
  app!: INestApplication;
  servidor!: ReturnType<INestApplication['getHttpServer']>;

  /** Prepara reloj, contraseñas rápidas y silencia los avisos del registro. */
  static preparar() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(AHORA);
    vi.spyOn(bcrypt, 'hash').mockImplementation(((clave: string) =>
      hashOriginal(clave, 4)) as never);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  }

  static async crear(): Promise<Entorno> {
    const entorno = new Entorno();
    for (const [nombre, valor] of Object.entries({
      NODE_ENV: 'test',
      JWT_SECRET: 's'.repeat(32),
      WEB_PROXY_SECRET: '',
    })) {
      vi.stubEnv(nombre, valor);
    }
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        AuthModule,
        PlayerCharactersModule,
      ],
      providers: [{ provide: APP_PIPE, useValue: createValidationPipe() }],
    })
      .overrideModule(UsersModule)
      .useModule({
        module: class UsuariosDePrueba {},
        providers: [
          { provide: UsersService, useValue: entorno.users },
          PasswordService,
        ],
        exports: [UsersService, PasswordService],
      })
      .overrideProvider(RedisService)
      .useValue(entorno.redis)
      .overrideProvider(getRepositoryToken(EmailCode))
      .useValue(new CodigosEnMemoria())
      .overrideProvider(getRepositoryToken(GameAccount))
      .useValue({})
      .overrideProvider(getRepositoryToken(PlayerCharacter))
      .useValue({})
      .overrideProvider(getRepositoryToken(PlayerRelic))
      .useValue({})
      .overrideProvider(EmailService)
      .useValue(entorno.email)
      .overrideProvider(EnkaClient)
      .useValue(entorno.enka)
      .overrideProvider(PlayerCharactersRepo)
      .useValue(entorno.repo)
      .overrideProvider(CatalogoJuego)
      .useValue(entorno.catalogo)
      .compile();

    entorno.app = modulo.createNestApplication({ logger: false });
    configurarApp(entorno.app);
    await entorno.app.init();
    entorno.servidor = entorno.app.getHttpServer();
    return entorno;
  }

  async cerrar() {
    await this.app?.close();
  }

  /** Cuenta verificada con sesión abierta. */
  async usuario(correo: string): Promise<Usuario> {
    const id = randomUUID();
    this.users.usuarios.push({
      id,
      email: correo,
      password_hash: await hashOriginal(CLAVE, 4),
      username: correo.split('@')[0],
      email_verified_at: new Date('2026-12-01T00:00:00Z'),
      role: 'user',
      is_active: true,
      token_version: 1,
      username_changed_at: null,
      deletion_scheduled_at: null,
    });
    const respuesta = await request(this.servidor)
      .post('/auth/login')
      .send({ email: correo, password: CLAVE });
    expect(respuesta.status).toBe(200);
    const cookie = (
      respuesta.headers['set-cookie'] as unknown as string[]
    )[0].split(';')[0];
    return { id, correo, cookie };
  }

  get(ruta: string, u: Usuario) {
    return request(this.servidor).get(ruta).set('Cookie', u.cookie);
  }
  post(ruta: string, u: Usuario) {
    return request(this.servidor).post(ruta).set('Cookie', u.cookie);
  }
  put(ruta: string, u: Usuario) {
    return request(this.servidor).put(ruta).set('Cookie', u.cookie);
  }
  delete(ruta: string, u: Usuario) {
    return request(this.servidor).delete(ruta).set('Cookie', u.cookie);
  }

  /** Todo lo que un request rechazado no debe cambiar. */
  instantanea() {
    return structuredClone({
      ...this.repo.estado(),
      valores: [...this.redis.valores.entries()],
      contadores: [...this.redis.contadores.entries()],
    });
  }

  /** Deja correr los envíos en segundo plano. */
  enSegundoPlano() {
    return new Promise((r) => setImmediate(r));
  }

  /** Vincula y verifica un UID por HTTP (el showcase lleva el código en la firma). */
  async vincularYVerificar(
    u: Usuario,
    uid: string,
    showcase: Partial<EnkaShowcase> = {},
  ) {
    const enlace = await this.post('/game-account/link', u).send({ uid });
    expect(enlace.status).toBe(200);
    this.enka.respuestas.set(
      uid,
      showcaseEnka(uid, { firma: enlace.body.codigo, ...showcase }),
    );
    const verificacion = await this.post('/game-account/verify', u);
    expect(verificacion.status).toBe(200);
    return verificacion.body;
  }
}

/** Adelanta el reloj falso. */
export const avanzar = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** Espera (con tiempo real) a que se cumpla algo que pasa en segundo plano. */
export async function esperar(condicion: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !condicion(); i += 1) {
    await new Promise((r) => setTimeout(r, 5));
  }
  expect(condicion()).toBe(true);
}
