import type { EnkaCharacter } from '../enka/enka.types.js';
import type { GameAccount } from './game-account.entity.js';
import type { PlayerCharacter } from './player-character.entity.js';
import type { PlayerRelic } from './player-relic.entity.js';

/** Personaje guardado con sus reliquias siempre cargadas. */
export type PersonajeGuardado = Omit<PlayerCharacter, 'user' | 'relics'> & {
  relics: Omit<PlayerRelic, 'player_character' | 'player_character_id'>[];
};

export type CuentaJuego = Omit<GameAccount, 'user'>;

/** La cuenta que tiene un UID, con el email de su dueño (para avisarle del traspaso). */
export type CuentaConDueno = CuentaJuego & { email: string };

/** El usuario ya tiene un UID vinculado (restricción única de `user_id`). */
export class CuentaDuplicadaError extends Error {
  constructor() {
    super('El usuario ya tiene una cuenta de juego');
    this.name = 'CuentaDuplicadaError';
  }
}

/** Operaciones dentro de una transacción. Todas ven y escriben lo mismo que el resto de la transacción. */
export interface RepoTx {
  /** Serializa las transacciones que tocan el mismo UID (dura hasta el final de la transacción). */
  bloquearUid(uid: string): Promise<void>;
  /**
   * Serializa toda transacción que escribe o borra los personajes de un mismo usuario: el PUT,
   * `DELETE /player-characters/:id`, sync, verificar (el suyo y el del dueño anterior en un
   * traspaso), conflictos y desvincular. Va siempre después de `bloquearUid` y de la fila de la
   * cuenta (`bloquearCuentaDe`, o `borrarCuenta` en el traspaso) y antes de leer los personajes;
   * ese orden evita interbloqueos con quien desvincula o sincroniza. Así dos escrituras no chocan
   * con la clave única ni con la FK de las reliquias, y no se pierde una edición manual.
   */
  bloquearPersonajes(userId: string): Promise<void>;
  /** La cuenta del usuario con la fila bloqueada (`FOR UPDATE`) hasta el final de la transacción. */
  bloquearCuentaDe(userId: string): Promise<CuentaJuego | null>;
  cuentaPorUid(uid: string): Promise<CuentaConDueno | null>;
  crearCuenta(datos: Omit<CuentaJuego, 'id'>): Promise<CuentaJuego>;
  actualizarCuenta(
    id: string,
    cambios: Partial<
      Pick<CuentaJuego, 'nickname' | 'level' | 'synced_at' | 'next_sync_at'>
    >,
  ): Promise<void>;
  borrarCuenta(id: string): Promise<void>;
  /** `true` si había algo que borrar, con sus reliquias. Los `manual` también se pueden quitar (R23). */
  quitarPersonaje(userId: string, characterId: number): Promise<boolean>;
  /** Borra los personajes `enka` del usuario (y sus reliquias); los `manual` quedan. */
  borrarPersonajesEnka(userId: string): Promise<void>;
  personaje(
    userId: string,
    characterId: number,
  ): Promise<PersonajeGuardado | null>;
  /** Crea o reemplaza entero el personaje y sus reliquias; queda con origen `enka`. */
  reemplazarPorEnka(
    userId: string,
    personaje: EnkaCharacter,
    ahora: Date,
  ): Promise<void>;
  /**
   * Crea o reemplaza entero el personaje y sus reliquias; queda con origen `manual` (R31).
   * Conserva `created_at` y cambia `updated_at`. Escribe igual que `reemplazarPorEnka`.
   */
  guardarManual(
    userId: string,
    personaje: EnkaCharacter,
    ahora: Date,
  ): Promise<void>;
}

/** Acceso a los datos de los personajes del jugador. Es el token de inyección. */
export abstract class PlayerCharactersRepo {
  /** Todo o nada. Si `trabajo` rechaza, no queda ningún cambio. */
  abstract transaccion<T>(trabajo: (tx: RepoTx) => Promise<T>): Promise<T>;
  abstract cuenta(userId: string): Promise<CuentaJuego | null>;
  abstract personajes(userId: string): Promise<PersonajeGuardado[]>;
  abstract personaje(
    userId: string,
    characterId: number,
  ): Promise<PersonajeGuardado | null>;
}
