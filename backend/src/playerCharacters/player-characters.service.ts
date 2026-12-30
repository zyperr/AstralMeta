import { Injectable } from '@nestjs/common';
import { consultarDependencia } from '../auth/dependencia.js';
import { CatalogoJuego } from './catalogo-juego.js';
import { personajeNoEncontrado } from './game-account.constants.js';
import {
  desdeGuardado,
  idsDe,
  vistaPersonaje,
  type PersonajeVista,
} from './personaje-vista.js';
import { PlayerCharactersRepo } from './player-characters.repo.js';

/** Lista y quita los personajes guardados del usuario (R21-R23). */
@Injectable()
export class PlayerCharactersService {
  constructor(
    private readonly repo: PlayerCharactersRepo,
    private readonly catalogo: CatalogoJuego,
  ) {}

  async listar(userId: string): Promise<{ personajes: PersonajeVista[] }> {
    return await consultarDependencia(async () => {
      const guardados = (await this.repo.personajes(userId)).map(desdeGuardado);
      if (guardados.length === 0) return { personajes: [] };
      const catalogo = await this.catalogo.cargar(idsDe(guardados));
      return { personajes: guardados.map((p) => vistaPersonaje(p, catalogo)) };
    });
  }

  /** R23: si sigue visible en el juego, vuelve en la próxima sincronización. */
  async quitar(userId: string, characterId: number): Promise<void> {
    const borrado = await consultarDependencia(() =>
      this.repo.quitarPersonaje(userId, characterId),
    );
    if (!borrado) throw personajeNoEncontrado();
  }
}
