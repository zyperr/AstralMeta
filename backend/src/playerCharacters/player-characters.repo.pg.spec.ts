/**
 * Transacciones reales contra PostgreSQL (US-16). Los dobles en memoria no
 * prueban bloqueos ni restricciones, así que estos tests corren el servicio y el
 * repositorio verdaderos sobre una base descartable.
 *
 * Solo corren con `PG_TEST_URL` apuntando a una base cuyo nombre incluya `test`
 * (nunca la de desarrollo). El esquema sale de las entidades con `synchronize`
 * y se vacía entre tests. Ver la skill `entorno-local` para crear la base.
 */
import { HttpException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EmailFalso } from '../registro/en-memoria.fake-spec.js';
import { RedisOAuthEnMemoria } from '../oauth/oauth.fake-spec.js';
import { OAuthEstadoService } from '../oauth/oauth-estado.js';
import { LimiteSimpleService } from '../registro/limite-simple.service.js';
import type { EmailService } from '../email/email.service.js';
import type { EnkaShowcase } from '../enka/enka.types.js';
import { User } from '../users/user.entity.js';
import {
  CatalogoEnMemoria,
  CAT,
  personajeEnka,
  reliquiaEnka,
  showcaseEnka,
} from './player-characters.fake-spec.js';
import { GameAccount } from './game-account.entity.js';
import { GameAccountService } from './game-account.service.js';
import { PlayerCharacter } from './player-character.entity.js';
import { PlayerCharactersTypeOrmRepo } from './player-characters.repo.typeorm.js';
import type { RepoTx } from './player-characters.repo.js';
import { PlayerCharactersService } from './player-characters.service.js';
import { PlayerRelic } from './player-relic.entity.js';
import type { ShowcaseService } from './showcase.service.js';

const URL_PRUEBA = process.env.PG_TEST_URL?.trim();
const UID_A = '700000001';
const UID_B = '700000002';

/** Repositorio que puede detener una transacción de sincronización con la fila ya bloqueada. */
class RepoConPuerta extends PlayerCharactersTypeOrmRepo {
  puerta?: Promise<void>;
  detenida = false;
  /** Detiene un borrado de `DELETE /player-characters` ya ejecutado, con el bloqueo tomado. */
  puertaBorrado?: Promise<void>;
  borradoDetenido = false;

  override transaccion<T>(trabajo: (tx: RepoTx) => Promise<T>): Promise<T> {
    return super.transaccion(async (tx) => {
      const reemplazar = tx.reemplazarPorEnka.bind(tx);
      tx.reemplazarPorEnka = async (...args) => {
        if (this.puerta) {
          this.detenida = true;
          await this.puerta;
        }
        return reemplazar(...args);
      };
      const quitar = tx.quitarPersonaje.bind(tx);
      tx.quitarPersonaje = async (...args) => {
        const resultado = await quitar(...args);
        if (this.puertaBorrado) {
          this.borradoDetenido = true;
          await this.puertaBorrado;
        }
        return resultado;
      };
      return trabajo(tx);
    });
  }
}

describe.skipIf(!URL_PRUEBA)(
  'PostgreSQL real: transacciones de personajes',
  () => {
    let ds: DataSource;
    let repo: RepoConPuerta;
    let redis: RedisOAuthEnMemoria;
    let email: EmailFalso;
    let respuestas: Map<string, EnkaShowcase>;
    let servicio: GameAccountService;
    let personajes: PlayerCharactersService;
    let ana: string;
    let beto: string;

    beforeAll(async () => {
      const nombre = new URL(URL_PRUEBA!).pathname.slice(1);
      if (!/test/.test(nombre) || nombre === 'astral_meta') {
        throw new Error(
          'PG_TEST_URL debe apuntar a una base descartable de pruebas',
        );
      }
      ds = new DataSource({
        type: 'postgres',
        url: URL_PRUEBA,
        entities: [User, GameAccount, PlayerCharacter, PlayerRelic],
        synchronize: true,
      });
      await ds.initialize();
    });

    afterAll(async () => {
      await ds?.destroy();
    });

    async function crearUsuario(nombre: string): Promise<string> {
      const [fila] = await ds.query(
        `INSERT INTO users (email, username, email_verified_at) VALUES ($1, $2, now()) RETURNING id`,
        [`${nombre}@ejemplo.com`, nombre],
      );
      return fila.id as string;
    }

    beforeEach(async () => {
      await ds.query('TRUNCATE users CASCADE');
      repo = new RepoConPuerta(ds);
      redis = new RedisOAuthEnMemoria();
      email = new EmailFalso();
      respuestas = new Map();
      const estado = new OAuthEstadoService(redis as never);
      const limites = new LimiteSimpleService(redis as never);
      const showcases = {
        obtener: async (uid: string) => ({
          showcase: structuredClone(respuestas.get(uid)!),
          expiraEn: new Date(Date.now() + 60_000),
        }),
      } as unknown as ShowcaseService;
      const catalogo = new CatalogoEnMemoria();
      servicio = new GameAccountService(
        repo,
        showcases,
        estado,
        limites,
        catalogo,
        email as unknown as EmailService,
      );
      personajes = new PlayerCharactersService(repo, catalogo);
      ana = await crearUsuario('ana');
      beto = await crearUsuario('beto');
    });

    /** Vincula con el código en la firma y verifica. */
    async function verificar(
      userId: string,
      uid: string,
      extra: Partial<EnkaShowcase> = {},
    ) {
      const { codigo } = await servicio.vincular(userId, uid);
      respuestas.set(uid, showcaseEnka(uid, { firma: codigo, ...extra }));
      return servicio.verificar(userId);
    }

    const cuentas = () =>
      ds.query('SELECT user_id, uid FROM game_accounts ORDER BY uid');
    const chars = (userId: string) =>
      ds.query(
        'SELECT character_id, source, level FROM player_characters WHERE user_id = $1 ORDER BY character_id',
        [userId],
      );
    const reliquias = (userId: string) =>
      ds.query(
        `SELECT c.character_id, r.slot, r.source, r.level FROM player_relics r
       JOIN player_characters c ON c.id = r.player_character_id
       WHERE c.user_id = $1 ORDER BY c.character_id, r.slot`,
        [userId],
      );

    async function sembrarManual(
      userId: string,
      characterId: number,
      level = 40,
    ) {
      await ds.query(
        `INSERT INTO player_characters (user_id, character_id, variant_id, source, level, promotion, eidolon, traces)
       VALUES ($1, $2, $2, 'manual', $3, 3, 0, '[]')`,
        [userId, characterId, level],
      );
    }

    it('verificar guarda la cuenta, los personajes y las reliquias, y los lee de vuelta', async () => {
      const resultado = await verificar(ana, UID_A, {
        personajes: [
          personajeEnka(CAT.personaje, {
            relics: [reliquiaEnka('HEAD'), reliquiaEnka('BODY')],
          }),
        ],
      });

      expect(resultado).toMatchObject({
        mostrados: true,
        guardados: 1,
        reemplazados: [],
      });
      expect(await cuentas()).toEqual([{ user_id: ana, uid: UID_A }]);
      const { personajes: lista } = await personajes.listar(ana);
      expect(lista).toHaveLength(1);
      expect(lista[0].trazas).toEqual([{ pointId: 1001001, nivel: 1 }]);
      expect(lista[0].reliquias.map((r) => r.ranura)).toEqual(['HEAD', 'BODY']);
      expect(
        lista[0].reliquias[0].substats.map((s) => [
          s.afijoId,
          s.cantidad,
          s.mejoras,
        ]),
      ).toEqual([
        [3, 2, 3],
        [7, 1, 2],
      ]);
      expect(lista[0].reliquias[0].principal.valor).toBe(250);
    });

    it('traspaso: mueve el vínculo, borra solo lo de Enka del dueño anterior y lo avisa', async () => {
      await verificar(ana, UID_A, {
        personajes: [
          personajeEnka(CAT.personaje),
          personajeEnka(CAT.trazacaminos),
        ],
      });
      await ds.query(
        `DELETE FROM player_characters WHERE user_id = $1 AND character_id = $2`,
        [ana, CAT.trazacaminos],
      );
      await sembrarManual(ana, CAT.trazacaminos);
      await ds.query(
        `INSERT INTO player_relics (player_character_id, slot, relic_id, level, main_affix_id, sub_affixes, source)
       SELECT id, 'HEAD', 61011, 1, 1, '[]', 'manual' FROM player_characters WHERE user_id = $1 AND character_id = $2`,
        [ana, CAT.trazacaminos],
      );

      await verificar(beto, UID_A, {
        personajes: [personajeEnka(CAT.personaje)],
      });

      expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_A }]);
      expect(await chars(ana)).toEqual([
        { character_id: CAT.trazacaminos, source: 'manual', level: 40 },
      ]);
      expect(await reliquias(ana)).toEqual([
        {
          character_id: CAT.trazacaminos,
          slot: 'HEAD',
          source: 'manual',
          level: 1,
        },
      ]);
      expect(await chars(beto)).toEqual([
        { character_id: CAT.personaje, source: 'enka', level: 80 },
      ]);
      // Las reliquias del personaje de Enka borrado se fueron con él (cascada).
      expect(await reliquias(ana)).toHaveLength(1);
      await new Promise((r) => setImmediate(r));
      expect(email.enviados.map((m) => m.to)).toEqual(['ana@ejemplo.com']);
    });

    it('dos cuentas verifican el mismo UID a la vez: un solo dueño, sin errores, y el otro pierde lo de Enka', async () => {
      for (let vuelta = 0; vuelta < 8; vuelta += 1) {
        await ds.query('TRUNCATE game_accounts, player_characters CASCADE');
        email.enviados.length = 0;
        const a = await servicio.vincular(ana, UID_A);
        const b = await servicio.vincular(beto, UID_A);
        respuestas.set(
          UID_A,
          showcaseEnka(UID_A, { firma: `${a.codigo} ${b.codigo}` }),
        );

        const resultados = await Promise.allSettled([
          servicio.verificar(ana),
          servicio.verificar(beto),
        ]);

        expect(resultados.map((r) => r.status)).toEqual([
          'fulfilled',
          'fulfilled',
        ]);
        const filas = await cuentas();
        expect(filas).toHaveLength(1);
        const perdedor = filas[0].user_id === ana ? beto : ana;
        expect(await chars(perdedor)).toEqual([]);
        expect(await chars(filas[0].user_id)).toHaveLength(1);
        await new Promise((r) => setImmediate(r));
        expect(email.enviados).toHaveLength(1);
      }
    });

    it('el mismo usuario verificando dos veces a la vez: una gana y la otra recibe 409', async () => {
      const { codigo } = await servicio.vincular(ana, UID_A);
      respuestas.set(UID_A, showcaseEnka(UID_A, { firma: codigo }));

      const resultados = await Promise.allSettled([
        servicio.verificar(ana),
        servicio.verificar(ana),
      ]);

      const rechazada = resultados.find((r) => r.status === 'rejected') as
        PromiseRejectedResult | undefined;
      expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(
        1,
      );
      expect(rechazada?.reason).toBeInstanceOf(HttpException);
      expect((rechazada!.reason as HttpException).getStatus()).toBe(409);
      expect(await cuentas()).toEqual([{ user_id: ana, uid: UID_A }]);
      expect(await chars(ana)).toHaveLength(1);
    });

    it('un UID repetido o un usuario con dos cuentas lo rechaza la base', async () => {
      await verificar(ana, UID_A);

      await expect(
        ds.query(
          `INSERT INTO game_accounts (user_id, uid, nickname, level, verified_at) VALUES ($1, $2, 'x', 1, now())`,
          [beto, UID_A],
        ),
      ).rejects.toMatchObject({ code: '23505' });
      await expect(
        ds.query(
          `INSERT INTO game_accounts (user_id, uid, nickname, level, verified_at) VALUES ($1, $2, 'x', 1, now())`,
          [ana, UID_B],
        ),
      ).rejects.toMatchObject({ code: '23505' });
      await expect(
        ds.query(
          `INSERT INTO game_accounts (user_id, uid, nickname, level, verified_at) VALUES ($1, '012345678', 'x', 1, now())`,
          [beto],
        ),
      ).rejects.toMatchObject({ code: '23514' });
    });

    it('sincronizar reemplaza entero el personaje y sus reliquias, conserva los que ya no se muestran y la fecha de creación', async () => {
      await verificar(ana, UID_A, {
        personajes: [
          personajeEnka(CAT.personaje, {
            relics: [
              reliquiaEnka('HEAD'),
              reliquiaEnka('HAND'),
              reliquiaEnka('BODY'),
            ],
          }),
          personajeEnka(CAT.trazacaminos),
        ],
      });
      const [antes] = await ds.query(
        'SELECT id, created_at FROM player_characters WHERE user_id = $1 AND character_id = $2',
        [ana, CAT.personaje],
      );
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, {
          personajes: [
            personajeEnka(CAT.personaje, {
              level: 70,
              relics: [reliquiaEnka('FOOT', { level: 3 })],
            }),
          ],
        }),
      );

      const resultado = await servicio.sincronizar(ana);

      expect(resultado).toMatchObject({ guardados: 1, reemplazados: [] });
      expect(await chars(ana)).toEqual([
        { character_id: CAT.personaje, source: 'enka', level: 70 },
        { character_id: CAT.trazacaminos, source: 'enka', level: 80 },
      ]);
      expect(await reliquias(ana)).toEqual([
        { character_id: CAT.personaje, slot: 'FOOT', source: 'enka', level: 3 },
        {
          character_id: CAT.trazacaminos,
          slot: 'HEAD',
          source: 'enka',
          level: 15,
        },
      ]);
      const [despues] = await ds.query(
        'SELECT id, created_at FROM player_characters WHERE user_id = $1 AND character_id = $2',
        [ana, CAT.personaje],
      );
      expect(despues.id).toBe(antes.id);
      expect(despues.created_at).toEqual(antes.created_at);
    });

    it('si un personaje viola una restricción, no queda ningún cambio de la sincronización', async () => {
      await verificar(ana, UID_A, {
        personajes: [personajeEnka(CAT.personaje)],
      });
      const antes = { chars: await chars(ana), relics: await reliquias(ana) };
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, {
          nivel: 99,
          personajes: [
            personajeEnka(CAT.personaje, { level: 10, relics: [] }),
            personajeEnka(CAT.trazacaminos, { level: 81 }),
          ],
        }),
      );

      await expect(servicio.sincronizar(ana)).rejects.toBeInstanceOf(
        HttpException,
      );

      expect({ chars: await chars(ana), relics: await reliquias(ana) }).toEqual(
        antes,
      );
      const [cuenta] = await ds.query(
        'SELECT level FROM game_accounts WHERE user_id = $1',
        [ana],
      );
      expect(cuenta.level).toBe(70);
    });

    it('un manual distinto lo reemplaza Enka entero y se lista; el que no está en la vitrina no se toca', async () => {
      await verificar(ana, UID_A, { personajes: [], mostrados: false });
      await sembrarManual(ana, CAT.personaje, 40);
      await sembrarManual(ana, CAT.trazacaminos, 20);
      const fuera = await reliquias(ana);
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, { personajes: [personajeEnka(CAT.personaje)] }),
      );

      const sync = await servicio.sincronizar(ana);

      expect(sync).toMatchObject({ guardados: 1 });
      expect(sync.reemplazados.map((c) => c.characterId)).toEqual([
        CAT.personaje,
      ]);
      expect(await chars(ana)).toEqual([
        { character_id: CAT.personaje, source: 'enka', level: 80 },
        { character_id: CAT.trazacaminos, source: 'manual', level: 20 },
      ]);
      expect(
        (await reliquias(ana)).filter(
          (r: { character_id: number }) => r.character_id === CAT.personaje,
        ),
      ).toHaveLength(1);
      expect(
        (await reliquias(ana)).filter(
          (r: { character_id: number }) => r.character_id === CAT.trazacaminos,
        ),
      ).toEqual(
        fuera.filter(
          (r: { character_id: number }) => r.character_id === CAT.trazacaminos,
        ),
      );
    });

    it('desvincular borra el vínculo y lo de Enka; los manuales y sus reliquias quedan', async () => {
      await verificar(ana, UID_A, {
        personajes: [personajeEnka(CAT.personaje)],
      });
      await sembrarManual(ana, CAT.trazacaminos);
      await verificar(beto, UID_B, {
        personajes: [personajeEnka(CAT.personaje)],
      });

      await servicio.desvincular(ana);

      expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_B }]);
      expect(await chars(ana)).toEqual([
        { character_id: CAT.trazacaminos, source: 'manual', level: 40 },
      ]);
      expect(await reliquias(ana)).toEqual([]);
      expect(await chars(beto)).toHaveLength(1);
      expect(await reliquias(beto)).toHaveLength(1);
    });

    it('sincronizar con la fila bloqueada hace esperar a desvincular, y nunca queda un personaje de Enka sin vínculo', async () => {
      await verificar(ana, UID_A, { personajes: [], mostrados: false });
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, { personajes: [personajeEnka(CAT.personaje)] }),
      );
      let soltar!: () => void;
      repo.puerta = new Promise<void>((r) => (soltar = r));

      const sync = servicio.sincronizar(ana);
      while (!repo.detenida) await new Promise((r) => setTimeout(r, 5));
      let desvinculada = false;
      const desvinculacion = servicio
        .desvincular(ana)
        .then(() => (desvinculada = true));
      await new Promise((r) => setTimeout(r, 300));

      expect(desvinculada).toBe(false);
      soltar();
      await Promise.all([sync, desvinculacion]);

      expect(await cuentas()).toEqual([]);
      expect(await chars(ana)).toEqual([]);
    });

    it('un traspaso que llega durante una sincronización espera y le borra después lo que ella guardó', async () => {
      await verificar(ana, UID_A, { personajes: [], mostrados: false });
      const b = await servicio.vincular(beto, UID_A);
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, {
          firma: b.codigo,
          personajes: [personajeEnka(CAT.personaje)],
        }),
      );
      let soltar!: () => void;
      repo.puerta = new Promise<void>((r) => (soltar = r));

      const sync = servicio.sincronizar(ana);
      while (!repo.detenida) await new Promise((r) => setTimeout(r, 5));
      repo.puerta = undefined;
      let termino = false;
      const traspaso = servicio
        .verificar(beto)
        .then((r) => ((termino = true), r));
      await new Promise((r) => setTimeout(r, 300));

      expect(termino).toBe(false);
      soltar();
      await Promise.all([sync, traspaso]);

      expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_A }]);
      expect(await chars(ana)).toEqual([]);
      expect(await chars(beto)).toHaveLength(1);
    });

    it('si desvincula antes de que la sincronización abra su transacción, no se escribe nada', async () => {
      await verificar(ana, UID_A, { personajes: [], mostrados: false });
      respuestas.set(
        UID_A,
        showcaseEnka(UID_A, { personajes: [personajeEnka(CAT.personaje)] }),
      );
      const original = repo.transaccion.bind(repo);
      let desvincularAntes: Promise<void> | undefined;
      repo.transaccion = ((trabajo: never) => {
        // La primera transacción que abre la sincronización llega después de desvincular.
        repo.transaccion = original as never;
        desvincularAntes = servicio.desvincular(ana);
        return desvincularAntes.then(() => original(trabajo));
      }) as never;

      await expect(servicio.sincronizar(ana)).rejects.toMatchObject({
        response: { codigo: 'cuenta_no_vinculada' },
      });

      expect(await cuentas()).toEqual([]);
      expect(await chars(ana)).toEqual([]);
    });

    describe('guardar a mano (R27, R31, R32)', () => {
      const cuerpoA = {
        nivel: 20,
        reliquias: [
          { ranura: 'HEAD' as const, id: CAT.pieza, nivel: 3, principal: 1 },
        ],
      };
      const cuerpoB = {
        nivel: 30,
        reliquias: [
          {
            ranura: 'HAND' as const,
            id: CAT.piezaMano,
            nivel: 6,
            principal: 1,
          },
        ],
      };

      it('agrega sin UID vinculado y editar conserva la fila y la fecha de creación', async () => {
        const primera = await personajes.guardar(ana, CAT.personaje, cuerpoA);
        const [antes] = await ds.query(
          'SELECT id, created_at FROM player_characters WHERE user_id = $1',
          [ana],
        );

        const segunda = await personajes.guardar(ana, CAT.personaje, cuerpoB);

        expect(primera.personaje.origen).toBe('manual');
        expect(segunda.personaje.creadoEn).toBe(primera.personaje.creadoEn);
        expect(await cuentas()).toEqual([]);
        expect(await chars(ana)).toEqual([
          { character_id: CAT.personaje, source: 'manual', level: 30 },
        ]);
        expect(await reliquias(ana)).toEqual([
          {
            character_id: CAT.personaje,
            slot: 'HAND',
            source: 'manual',
            level: 6,
          },
        ]);
        const [despues] = await ds.query(
          'SELECT id, created_at FROM player_characters WHERE user_id = $1',
          [ana],
        );
        expect(despues).toEqual(antes);
      });

      it('un rechazo de validación no escribe nada', async () => {
        await personajes.guardar(ana, CAT.personaje, cuerpoA);
        const antes = { chars: await chars(ana), relics: await reliquias(ana) };

        await expect(
          personajes.guardar(ana, CAT.personaje, { ...cuerpoB, nivel: 81 }),
        ).rejects.toMatchObject({ response: { codigo: 'build_invalida' } });

        expect({
          chars: await chars(ana),
          relics: await reliquias(ana),
        }).toEqual(antes);
      });

      it('versionEsperada: la fecha leída coincide aunque la base guarde microsegundos; una vieja da 409 sin escribir', async () => {
        // `now()` guarda microsegundos; la vista y la comparación usan los milisegundos que lee pg.
        await sembrarManual(ana, CAT.personaje);
        const [{ micros }] = await ds.query(
          `SELECT extract(microseconds FROM updated_at)::int % 1000 AS micros FROM player_characters WHERE user_id = $1`,
          [ana],
        );
        const leida = (await personajes.listar(ana)).personajes[0]
          .actualizadoEn;

        const guardado = await personajes.guardar(ana, CAT.personaje, {
          ...cuerpoA,
          versionEsperada: leida,
        });
        const antes = { chars: await chars(ana), relics: await reliquias(ana) };
        await expect(
          personajes.guardar(ana, CAT.personaje, {
            ...cuerpoB,
            versionEsperada: leida,
          }),
        ).rejects.toMatchObject({
          response: { codigo: 'personaje_cambiado' },
        });

        expect(typeof micros).toBe('number');
        expect(guardado.personaje.nivel).toBe(20);
        expect({
          chars: await chars(ana),
          relics: await reliquias(ana),
        }).toEqual(antes);
        // La fecha que devuelve un guardado sirve para el siguiente.
        await expect(
          personajes.guardar(ana, CAT.personaje, {
            ...cuerpoB,
            versionEsperada: guardado.personaje.actualizadoEn,
          }),
        ).resolves.toMatchObject({ personaje: { nivel: 30 } });
      });

      it.each(['.123999', '.999999', '.0005', '.000001', '.000'])(
        'versionEsperada: un updated_at con fracción %s escrito por SQL coincide con lo que muestra la lista',
        async (fraccion) => {
          await sembrarManual(ana, CAT.personaje);
          await ds.query(
            `UPDATE player_characters SET updated_at = $2::timestamptz WHERE user_id = $1`,
            [ana, `2026-12-31T10:20:30${fraccion}Z`],
          );
          const leida = (await personajes.listar(ana)).personajes[0]
            .actualizadoEn;

          await expect(
            personajes.guardar(ana, CAT.personaje, {
              ...cuerpoB,
              versionEsperada: leida,
            }),
          ).resolves.toMatchObject({ personaje: { nivel: 30 } });
        },
      );

      it('dos PUT simultáneos con la misma versionEsperada: uno guarda y el otro recibe 409, sin mezclar', async () => {
        for (let vuelta = 0; vuelta < 10; vuelta += 1) {
          await ds.query('TRUNCATE player_characters CASCADE');
          await sembrarManual(ana, CAT.personaje);
          const leida = (await personajes.listar(ana)).personajes[0]
            .actualizadoEn;

          const resultados = await Promise.allSettled([
            personajes.guardar(ana, CAT.personaje, {
              ...cuerpoA,
              versionEsperada: leida,
            }),
            personajes.guardar(ana, CAT.personaje, {
              ...cuerpoB,
              versionEsperada: leida,
            }),
          ]);

          const ganadores = resultados.filter((r) => r.status === 'fulfilled');
          const perdedores = resultados.filter((r) => r.status === 'rejected');
          expect(ganadores).toHaveLength(1);
          expect(perdedores).toHaveLength(1);
          const motivo = (perdedores[0] as PromiseRejectedResult).reason;
          expect(motivo).toMatchObject({
            response: { codigo: 'personaje_cambiado' },
          });
          expect((motivo as HttpException).getStatus()).toBe(409);
          const ganoA = resultados[0].status === 'fulfilled';
          expect(await chars(ana)).toEqual([
            {
              character_id: CAT.personaje,
              source: 'manual',
              level: ganoA ? 20 : 30,
            },
          ]);
          expect(await reliquias(ana)).toEqual([
            ganoA
              ? {
                  character_id: CAT.personaje,
                  slot: 'HEAD',
                  source: 'manual',
                  level: 3,
                }
              : {
                  character_id: CAT.personaje,
                  slot: 'HAND',
                  source: 'manual',
                  level: 6,
                },
          ]);
        }
      });

      it('dos PUT simultáneos iguales con versionEsperada null (reintento): los dos 200, una fila y la misma versión', async () => {
        for (let vuelta = 0; vuelta < 10; vuelta += 1) {
          await ds.query('TRUNCATE player_characters CASCADE');
          const pedido = { ...cuerpoB, versionEsperada: null };

          const [uno, dos] = await Promise.all([
            personajes.guardar(ana, CAT.personaje, pedido),
            personajes.guardar(ana, CAT.personaje, pedido),
          ]);

          expect(dos).toEqual(uno);
          expect(await chars(ana)).toEqual([
            { character_id: CAT.personaje, source: 'manual', level: 30 },
          ]);
          expect(await reliquias(ana)).toHaveLength(1);
        }
      });

      it('dos PUT simultáneos de un personaje nuevo con versionEsperada null: una sola fila y un 409', async () => {
        for (let vuelta = 0; vuelta < 10; vuelta += 1) {
          await ds.query('TRUNCATE player_characters CASCADE');

          const resultados = await Promise.allSettled([
            personajes.guardar(ana, CAT.personaje, {
              ...cuerpoA,
              versionEsperada: null,
            }),
            personajes.guardar(ana, CAT.personaje, {
              ...cuerpoB,
              versionEsperada: null,
            }),
          ]);

          expect(resultados.map((r) => r.status).sort()).toEqual([
            'fulfilled',
            'rejected',
          ]);
          const perdedor = resultados.find(
            (r) => r.status === 'rejected',
          ) as PromiseRejectedResult;
          expect(perdedor.reason).toMatchObject({
            response: { codigo: 'personaje_cambiado' },
          });
          expect((perdedor.reason as HttpException).getStatus()).toBe(409);
          const ganoA = resultados[0].status === 'fulfilled';
          expect(await chars(ana)).toEqual([
            {
              character_id: CAT.personaje,
              source: 'manual',
              level: ganoA ? 20 : 30,
            },
          ]);
          const relics = await reliquias(ana);
          expect(relics).toHaveLength(1);
          expect(relics[0]).toMatchObject({ slot: ganoA ? 'HEAD' : 'HAND' });
        }
      });

      it('una sincronización entre abrir el editor y guardar: 409 y lo de Enka queda intacto', async () => {
        await verificar(ana, UID_A, { personajes: [], mostrados: false });
        respuestas.set(
          UID_A,
          showcaseEnka(UID_A, { personajes: [personajeEnka(CAT.personaje)] }),
        );
        await servicio.sincronizar(ana);
        const leida = (await personajes.listar(ana)).personajes[0]
          .actualizadoEn;
        // Otra pestaña sincroniza mientras el editor sigue abierto.
        await servicio.sincronizar(ana);
        const antes = { chars: await chars(ana), relics: await reliquias(ana) };

        await expect(
          personajes.guardar(ana, CAT.personaje, {
            ...cuerpoB,
            versionEsperada: leida,
          }),
        ).rejects.toMatchObject({
          response: { codigo: 'personaje_cambiado' },
        });

        expect({
          chars: await chars(ana),
          relics: await reliquias(ana),
        }).toEqual(antes);
      });

      it('dos PUT simultáneos del mismo personaje nuevo: sin errores, una sola fila y reliquias de uno solo', async () => {
        for (let vuelta = 0; vuelta < 10; vuelta += 1) {
          await ds.query('TRUNCATE player_characters CASCADE');

          const resultados = await Promise.allSettled([
            personajes.guardar(ana, CAT.personaje, cuerpoA),
            personajes.guardar(ana, CAT.personaje, cuerpoB),
          ]);

          expect(resultados.map((r) => r.status)).toEqual([
            'fulfilled',
            'fulfilled',
          ]);
          const filas = await chars(ana);
          expect(filas).toHaveLength(1);
          const relics = await reliquias(ana);
          expect(relics).toHaveLength(1);
          // O quedó todo lo del pedido A o todo lo del B, nunca mezclado.
          const ganoA = filas[0].level === 20;
          expect(relics[0]).toMatchObject(
            ganoA ? { slot: 'HEAD', level: 3 } : { slot: 'HAND', level: 6 },
          );
        }
      });

      it('un PUT contra una sincronización a la vez: sin errores, gana entero el último y nunca se mezclan', async () => {
        await verificar(ana, UID_A, { personajes: [], mostrados: false });
        for (let vuelta = 0; vuelta < 10; vuelta += 1) {
          await ds.query('TRUNCATE player_characters CASCADE');
          respuestas.set(
            UID_A,
            showcaseEnka(UID_A, {
              personajes: [personajeEnka(CAT.personaje)],
            }),
          );

          const resultados = await Promise.allSettled([
            personajes.guardar(ana, CAT.personaje, cuerpoB),
            servicio.sincronizar(ana),
          ]);

          expect(resultados.map((r) => r.status)).toEqual([
            'fulfilled',
            'fulfilled',
          ]);
          const filas = await chars(ana);
          expect(filas).toHaveLength(1);
          // O quedó todo lo del PUT o todo lo de Enka, según quién escribió último (R33).
          const ganoManual = filas[0].source === 'manual';
          expect(filas).toEqual([
            ganoManual
              ? { character_id: CAT.personaje, source: 'manual', level: 30 }
              : { character_id: CAT.personaje, source: 'enka', level: 80 },
          ]);
          expect(await reliquias(ana)).toEqual([
            ganoManual
              ? {
                  character_id: CAT.personaje,
                  slot: 'HAND',
                  source: 'manual',
                  level: 6,
                }
              : {
                  character_id: CAT.personaje,
                  slot: 'HEAD',
                  source: 'enka',
                  level: 15,
                },
          ]);
        }
      });

      it('un editor abierto antes de sincronizar recibe 409 personaje_cambiado y no pisa lo de Enka', async () => {
        await verificar(ana, UID_A, { personajes: [], mostrados: false });
        await sembrarManual(ana, CAT.personaje, 40);
        const version = (await personajes.listar(ana)).personajes[0]
          .actualizadoEn;
        respuestas.set(
          UID_A,
          showcaseEnka(UID_A, { personajes: [personajeEnka(CAT.personaje)] }),
        );
        await new Promise((r) => setTimeout(r, 5));
        await servicio.sincronizar(ana);

        await expect(
          personajes.guardar(ana, CAT.personaje, {
            ...cuerpoB,
            versionEsperada: version,
          }),
        ).rejects.toMatchObject({
          response: { codigo: 'personaje_cambiado' },
        });

        expect(await chars(ana)).toEqual([
          { character_id: CAT.personaje, source: 'enka', level: 80 },
        ]);
      });

      it('en el orden de bloqueos del servicio no hay interbloqueo entre verificar, sincronizar y PUT', async () => {
        const b = await servicio.vincular(beto, UID_A);
        respuestas.set(
          UID_A,
          showcaseEnka(UID_A, {
            firma: b.codigo,
            personajes: [personajeEnka(CAT.personaje)],
          }),
        );
        await verificar(ana, UID_B, { personajes: [], mostrados: false });
        respuestas.set(
          UID_B,
          showcaseEnka(UID_B, { personajes: [personajeEnka(CAT.personaje)] }),
        );

        const resultados = await Promise.allSettled([
          servicio.verificar(beto),
          servicio.sincronizar(ana),
          personajes.guardar(ana, CAT.personaje, cuerpoA),
          personajes.guardar(beto, CAT.personaje, cuerpoB),
        ]);

        expect(resultados.map((r) => r.status)).toEqual([
          'fulfilled',
          'fulfilled',
          'fulfilled',
          'fulfilled',
        ]);
      });
    });

    /** Ninguna carrera puede terminar en un 5xx: ni FK, ni interbloqueo, ni un error crudo. */
    const sin5xx = (resultados: PromiseSettledResult<unknown>[]) =>
      resultados.map((r) =>
        r.status === 'fulfilled'
          ? 'ok'
          : r.reason instanceof HttpException && r.reason.getStatus() < 500
            ? r.reason.getStatus()
            : `ERROR: ${String((r.reason as Error)?.message ?? r.reason)}`,
      );

    describe('guardar a mano contra borrados y traspasos', () => {
      const piezaCabeza = {
        ranura: 'HEAD' as const,
        id: CAT.pieza,
        nivel: 3,
        principal: 1,
      };
      const piezaMano = {
        ranura: 'HAND' as const,
        id: CAT.piezaMano,
        nivel: 6,
        principal: 1,
      };

      it.each([
        ['con reliquias', [piezaCabeza, piezaMano]],
        ['sin reliquias', []],
      ])(
        'un PUT contra DELETE /player-characters del mismo personaje, %s: nunca un 5xx',
        async (_caso, piezas) => {
          for (let vuelta = 0; vuelta < 25; vuelta += 1) {
            await ds.query('TRUNCATE player_characters CASCADE');
            await personajes.guardar(ana, CAT.personaje, {
              nivel: 20,
              reliquias: [piezaCabeza, piezaMano],
            });

            const resultados = await Promise.allSettled([
              personajes.guardar(ana, CAT.personaje, {
                nivel: 30,
                reliquias: piezas,
              }),
              personajes.quitar(ana, CAT.personaje),
            ]);

            const [put, borrado] = sin5xx(resultados);
            expect(put).toBe('ok');
            expect(['ok', 404]).toContain(borrado);
            // O quedó el PUT entero o no quedó nada, nunca reliquias sueltas.
            const filas = await chars(ana);
            const relics = await reliquias(ana);
            if (filas.length === 0) expect(relics).toEqual([]);
            else expect(relics).toHaveLength(piezas.length);
          }
        },
      );

      it('un PUT espera a un borrado abierto en otra transacción y después agrega el personaje entero', async () => {
        await personajes.guardar(ana, CAT.personaje, {
          nivel: 20,
          reliquias: [piezaCabeza, piezaMano],
        });
        let soltar!: () => void;
        repo.puertaBorrado = new Promise<void>((r) => (soltar = r));

        const borrado = personajes.quitar(ana, CAT.personaje);
        while (!repo.borradoDetenido)
          await new Promise((r) => setTimeout(r, 5));
        repo.puertaBorrado = undefined;
        let termino = false;
        const put = personajes
          .guardar(ana, CAT.personaje, { nivel: 30, reliquias: [piezaMano] })
          .then((r) => ((termino = true), r));
        await new Promise((r) => setTimeout(r, 300));

        expect(termino).toBe(false);
        soltar();
        await Promise.all([borrado, put]);

        expect(await chars(ana)).toEqual([
          { character_id: CAT.personaje, source: 'manual', level: 30 },
        ]);
        expect(await reliquias(ana)).toEqual([
          {
            character_id: CAT.personaje,
            slot: 'HAND',
            source: 'manual',
            level: 6,
          },
        ]);
      });

      async function preparaTraspaso(conReliquias: boolean): Promise<void> {
        await ds.query('TRUNCATE game_accounts, player_characters CASCADE');
        redis.contadores.clear();
        await verificar(ana, UID_A, {
          personajes: [
            personajeEnka(CAT.personaje, {
              relics: conReliquias ? [reliquiaEnka('HEAD')] : [],
            }),
          ],
        });
        const b = await servicio.vincular(beto, UID_A);
        respuestas.set(
          UID_A,
          showcaseEnka(UID_A, {
            firma: b.codigo,
            personajes: [personajeEnka(CAT.trazacaminos)],
          }),
        );
      }

      it.each([
        ['con reliquias', true],
        ['sin reliquias', false],
      ])(
        'un PUT del dueño anterior contra el traspaso, %s: nunca un 5xx y no se pierde la edición',
        async (_caso, conReliquias) => {
          for (let vuelta = 0; vuelta < 40; vuelta += 1) {
            await preparaTraspaso(conReliquias);

            const resultados = await Promise.allSettled([
              servicio.verificar(beto),
              personajes.guardar(ana, CAT.personaje, {
                nivel: 30,
                reliquias: [piezaMano],
              }),
            ]);

            expect(sin5xx(resultados)).toEqual(['ok', 'ok']);
            expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_A }]);
            expect(await chars(ana)).toEqual([
              { character_id: CAT.personaje, source: 'manual', level: 30 },
            ]);
            expect(await reliquias(ana)).toEqual([
              {
                character_id: CAT.personaje,
                slot: 'HAND',
                source: 'manual',
                level: 6,
              },
            ]);
          }
        },
      );

      it('el desvincular del dueño anterior contra el traspaso: sin interbloqueo ni 5xx', async () => {
        for (let vuelta = 0; vuelta < 12; vuelta += 1) {
          await preparaTraspaso(true);

          const resultados = await Promise.allSettled([
            servicio.verificar(beto),
            servicio.desvincular(ana),
          ]);

          expect(sin5xx(resultados)).toEqual(['ok', 'ok']);
          expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_A }]);
          expect(await chars(ana)).toEqual([]);
        }
      });

      it('la sincronización del dueño anterior contra el traspaso: sin interbloqueo ni 5xx', async () => {
        for (let vuelta = 0; vuelta < 12; vuelta += 1) {
          await preparaTraspaso(true);
          const deBeto = respuestas.get(UID_A)!;
          respuestas.set(
            UID_A,
            showcaseEnka(UID_A, {
              firma: deBeto.firma,
              personajes: [personajeEnka(CAT.personaje, { level: 70 })],
            }),
          );

          const resultados = await Promise.allSettled([
            servicio.verificar(beto),
            servicio.sincronizar(ana),
          ]);

          const [traspaso, sync] = sin5xx(resultados);
          expect(traspaso).toBe('ok');
          // Si el traspaso gana, la cuenta de ana ya no existe: 409, no un error.
          expect(['ok', 409]).toContain(sync);
          expect(await cuentas()).toEqual([{ user_id: beto, uid: UID_A }]);
          expect(await chars(ana)).toEqual([]);
        }
      });
    });

    it('quitar un personaje borra sus reliquias; borrar la cuenta borra todo (R25)', async () => {
      await verificar(ana, UID_A, {
        personajes: [
          personajeEnka(CAT.personaje),
          personajeEnka(CAT.trazacaminos),
        ],
      });

      await personajes.quitar(ana, CAT.personaje);
      expect(
        (await reliquias(ana)).map(
          (r: { character_id: number }) => r.character_id,
        ),
      ).toEqual([CAT.trazacaminos]);

      await ds.query('DELETE FROM users WHERE id = $1', [ana]);

      expect(await cuentas()).toEqual([]);
      expect(await chars(ana)).toEqual([]);
      expect(await reliquias(ana)).toEqual([]);
    });
  },
);
