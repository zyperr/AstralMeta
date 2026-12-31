import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { EnkaCharacter } from '../enka/enka.types.js';
import { errorCode } from '../users/utils/error-code.js';
import { GameAccount } from './game-account.entity.js';
import { PlayerCharacter } from './player-character.entity.js';
import {
  RELIC_SLOTS,
  type PlayerDataSource,
} from './player-characters.constants.js';
import {
  CuentaDuplicadaError,
  PlayerCharactersRepo,
  type CuentaConDueno,
  type CuentaJuego,
  type PersonajeGuardado,
  type RepoTx,
} from './player-characters.repo.js';
import { PlayerRelic } from './player-relic.entity.js';

const UNIQUE_VIOLATION = '23505';

function ordenarReliquias(personaje: PlayerCharacter): PersonajeGuardado {
  const relics = [...(personaje.relics ?? [])].sort(
    (a, b) => RELIC_SLOTS.indexOf(a.slot) - RELIC_SLOTS.indexOf(b.slot),
  );
  const { user: _user, ...resto } = personaje;
  return { ...resto, relics } as PersonajeGuardado;
}

async function leerPersonaje(
  manager: EntityManager,
  userId: string,
  characterId: number,
): Promise<PersonajeGuardado | null> {
  const personaje = await manager.getRepository(PlayerCharacter).findOne({
    where: { user_id: userId, character_id: characterId },
    relations: { relics: true },
  });
  return personaje ? ordenarReliquias(personaje) : null;
}

class TxTypeOrm implements RepoTx {
  constructor(private readonly manager: EntityManager) {}

  async bloquearUid(uid: string): Promise<void> {
    await this.manager.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`game_uid:${uid}`],
    );
  }

  async bloquearPersonajes(userId: string): Promise<void> {
    await this.manager.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`player_characters:${userId}`],
    );
  }

  async bloquearCuentaDe(userId: string): Promise<CuentaJuego | null> {
    return await this.manager
      .getRepository(GameAccount)
      .createQueryBuilder('c')
      .setLock('pessimistic_write')
      .where('c.user_id = :userId', { userId })
      .getOne();
  }

  async cuentaPorUid(uid: string): Promise<CuentaConDueno | null> {
    const filas: (CuentaJuego & { email: string })[] = await this.manager
      .createQueryBuilder()
      .select('c.*')
      .addSelect('u.email', 'email')
      .from(GameAccount, 'c')
      .innerJoin('users', 'u', 'u.id = c.user_id')
      .where('c.uid = :uid', { uid })
      .getRawMany();
    return filas[0] ?? null;
  }

  async crearCuenta(datos: Omit<CuentaJuego, 'id'>): Promise<CuentaJuego> {
    try {
      const resultado = await this.manager
        .getRepository(GameAccount)
        .insert(datos);
      return { ...datos, id: resultado.identifiers[0].id as string };
    } catch (error) {
      // Un UID repetido no puede pasar: `bloquearUid` serializa y `cuentaPorUid` lo libera.
      if (
        errorCode(error) === UNIQUE_VIOLATION &&
        String((error as { constraint?: string }).constraint) ===
          'game_accounts_user_unique'
      ) {
        throw new CuentaDuplicadaError();
      }
      throw error;
    }
  }

  async actualizarCuenta(
    id: string,
    cambios: Parameters<RepoTx['actualizarCuenta']>[1],
  ): Promise<void> {
    await this.manager.getRepository(GameAccount).update({ id }, cambios);
  }

  async borrarCuenta(id: string): Promise<void> {
    await this.manager.getRepository(GameAccount).delete({ id });
  }

  async borrarPersonajesEnka(userId: string): Promise<void> {
    await this.manager
      .getRepository(PlayerCharacter)
      .delete({ user_id: userId, source: 'enka' });
  }

  personaje(userId: string, characterId: number) {
    return leerPersonaje(this.manager, userId, characterId);
  }

  async quitarPersonaje(userId: string, characterId: number): Promise<boolean> {
    const resultado = await this.manager
      .getRepository(PlayerCharacter)
      .delete({ user_id: userId, character_id: characterId });
    return (resultado.affected ?? 0) > 0;
  }

  reemplazarPorEnka(
    userId: string,
    personaje: EnkaCharacter,
    ahora: Date,
  ): Promise<void> {
    return this.escribir(userId, personaje, 'enka', ahora);
  }

  guardarManual(
    userId: string,
    personaje: EnkaCharacter,
    ahora: Date,
  ): Promise<void> {
    return this.escribir(userId, personaje, 'manual', ahora);
  }

  /** Una sola escritura para los dos orígenes: solo cambia `source`. */
  private async escribir(
    userId: string,
    personaje: EnkaCharacter,
    source: PlayerDataSource,
    ahora: Date,
  ): Promise<void> {
    const personajes = this.manager.getRepository(PlayerCharacter);
    const reliquias = this.manager.getRepository(PlayerRelic);
    const valores = {
      variant_id: personaje.variant_id,
      source,
      level: personaje.level,
      promotion: personaje.promotion,
      eidolon: personaje.eidolon,
      enhanced_id: personaje.enhanced_id,
      traces: personaje.traces,
      light_cone_id: personaje.light_cone_id,
      light_cone_level: personaje.light_cone_level,
      light_cone_promotion: personaje.light_cone_promotion,
      light_cone_superimposition: personaje.light_cone_superimposition,
      updated_at: ahora,
    };

    const previo = await personajes.findOne({
      where: { user_id: userId, character_id: personaje.character_id },
    });
    let id: string;
    if (previo) {
      id = previo.id;
      await personajes.update({ id }, valores);
      await reliquias.delete({ player_character_id: id });
    } else {
      const resultado = await personajes.insert({
        user_id: userId,
        character_id: personaje.character_id,
        created_at: ahora,
        ...valores,
      });
      id = resultado.identifiers[0].id as string;
    }
    if (personaje.relics.length > 0) {
      await reliquias.insert(
        personaje.relics.map((r) => ({
          player_character_id: id,
          slot: r.slot,
          relic_id: r.relic_id,
          level: r.level,
          main_affix_id: r.main_affix_id,
          sub_affixes: r.sub_affixes,
          source,
        })),
      );
    }
  }
}

/** PostgreSQL: transacciones con `FOR UPDATE` y bloqueo por UID. */
@Injectable()
export class PlayerCharactersTypeOrmRepo extends PlayerCharactersRepo {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  transaccion<T>(trabajo: (tx: RepoTx) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      trabajo(new TxTypeOrm(manager)),
    );
  }

  async cuenta(userId: string): Promise<CuentaJuego | null> {
    return await this.dataSource
      .getRepository(GameAccount)
      .findOne({ where: { user_id: userId } });
  }

  async personajes(userId: string): Promise<PersonajeGuardado[]> {
    const filas = await this.dataSource.getRepository(PlayerCharacter).find({
      where: { user_id: userId },
      relations: { relics: true },
      order: { updated_at: 'DESC', character_id: 'ASC' },
    });
    return filas.map(ordenarReliquias);
  }

  personaje(userId: string, characterId: number) {
    return leerPersonaje(this.dataSource.manager, userId, characterId);
  }
}
