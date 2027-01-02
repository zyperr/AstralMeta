import { Injectable } from '@nestjs/common';
import { consultarDependencia } from '../auth/dependencia.js';
import { CatalogoJuego } from './catalogo-juego.js';
import {
  buildInvalida,
  personajeCambiado,
  personajeDesconocido,
  personajeNoEncontrado,
} from './game-account.constants.js';
import {
  desdeGuardado,
  idsDe,
  vistaPersonaje,
  type PersonajeVista,
} from './personaje-vista.js';
import { PlayerCharactersRepo } from './player-characters.repo.js';
import { sonIguales } from './showcase-aplicar.js';
import {
  idsParaValidar,
  validarBuild,
  type CuerpoBuild,
} from './validar-build.js';

/** Lista, guarda a mano y quita los personajes guardados del usuario (R21-R23). */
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

  /**
   * R27-R32: agrega o reemplaza entero el personaje con una carga manual. Valida todo con
   * el catálogo antes de abrir la transacción; un rechazo no escribe nada. Con
   * `versionEsperada`, si el guardado cambió desde que se abrió el editor responde 409,
   * salvo que lo guardado sea ya exactamente lo pedido (reintento): entonces responde 200 sin escribir.
   */
  async guardar(
    userId: string,
    characterId: number,
    cuerpo: CuerpoBuild,
  ): Promise<{ personaje: PersonajeVista }> {
    const catalogo = await consultarDependencia(() =>
      this.catalogo.cargar(idsParaValidar(characterId, cuerpo)),
    );
    const resultado = validarBuild(characterId, cuerpo, catalogo);
    if (resultado.tipo === 'personaje_desconocido') {
      throw personajeDesconocido();
    }
    if (resultado.tipo === 'invalida') throw buildInvalida(resultado.errores);

    const ahora = new Date();
    const guardado = await consultarDependencia(() =>
      this.repo.transaccion(async (tx) => {
        await tx.bloquearPersonajes(userId);
        if (cuerpo.versionEsperada !== undefined) {
          const actual = await tx.personaje(userId, characterId);
          if (
            !mismaVersion(actual?.updated_at ?? null, cuerpo.versionEsperada)
          ) {
            // Reintento de un guardado que sí se hizo pero cuya respuesta se perdió: lo guardado ya es
            // lo pedido, así que se responde igual que la primera vez, sin escribir (T9: mismo pedido,
            // mismo resultado). Solo si es manual y de la misma variante; si no, otro lo cambió.
            if (
              actual?.source === 'manual' &&
              actual.variant_id === resultado.personaje.variant_id &&
              sonIguales(actual, resultado.personaje)
            ) {
              return actual;
            }
            throw personajeCambiado();
          }
        }
        await tx.guardarManual(userId, resultado.personaje, ahora);
        return await tx.personaje(userId, characterId);
      }),
    );
    // El catálogo ya trae todo lo que necesita la vista: pieza, set, afijos y cono.
    return { personaje: vistaPersonaje(desdeGuardado(guardado!), catalogo) };
  }

  /** R23: si sigue visible en el juego, vuelve en la próxima sincronización. */
  async quitar(userId: string, characterId: number): Promise<void> {
    const borrado = await consultarDependencia(() =>
      this.repo.transaccion(async (tx) => {
        await tx.bloquearPersonajes(userId);
        return await tx.quitarPersonaje(userId, characterId);
      }),
    );
    if (!borrado) throw personajeNoEncontrado();
  }
}

/**
 * Compara con la precisión de `actualizadoEn` (milisegundos): `updated_at` se escribe siempre
 * con un `Date` de JS y el driver de pg lo lee igual, así que uno sin cambios siempre coincide.
 * `null` de los dos lados es "todavía no estaba guardado".
 */
function mismaVersion(guardado: Date | null, esperada: string | null): boolean {
  if (guardado === null || esperada === null) return guardado === esperada;
  return guardado.getTime() === new Date(esperada).getTime();
}
