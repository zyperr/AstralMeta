import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { consultarDependencia } from '../auth/dependencia.js';
import { EmailService } from '../email/email.service.js';
import { emailUidTraspasado } from '../email/email.templates.js';
import { OAuthEstadoService } from '../oauth/oauth-estado.js';
import { conCupo, enviarEnSegundoPlano } from '../registro/envios.js';
import { LimiteSimpleService } from '../registro/limite-simple.service.js';
import { LimiteExcedidoException } from '../registro/limite-excedido.exception.js';
import { reglaVinculoUid } from '../registro/limites.js';
import { CatalogoJuego } from './catalogo-juego.js';
import {
  CARACTERES_CODIGO,
  claveConflictos,
  claveVinculo,
  CodigoNoVisibleException,
  conflictoVencido,
  cuentaCambio,
  cuentaNoVinculada,
  cuentaYaVinculada,
  LARGO_CODIGO,
  MENSAJES,
  PREFIJO_CODIGO,
  sinCodigo,
  VIGENCIA_CODIGO_SEGUNDOS,
  VIGENCIA_CONFLICTOS_SEGUNDOS,
} from './game-account.constants.js';
import type { EnkaCharacter } from '../enka/enka.types.js';
import {
  desdeEnka,
  desdeGuardado,
  idsDe,
  vistaPersonaje,
  type PersonajeParaVista,
  type PersonajeVista,
} from './personaje-vista.js';
import {
  CuentaDuplicadaError,
  PlayerCharactersRepo,
  type CuentaJuego,
} from './player-characters.repo.js';
import { aplicarPersonajes, type ConflictoCrudo } from './showcase-aplicar.js';
import { ShowcaseService } from './showcase.service.js';

export interface CuentaVista {
  uid: string;
  apodo: string;
  nivel: number;
  verificadaEn: string;
  sincronizadaEn: string | null;
  proximaEn: string | null;
}

export interface PendienteVista {
  uid: string;
  codigo: string;
  venceEn: string;
}

export interface ConflictoVista {
  characterId: number;
  manual: PersonajeVista;
  enka: PersonajeVista;
}

export interface ResultadoSync {
  mostrados: boolean;
  guardados: number;
  conflictos: ConflictoVista[];
  sincronizadoEn: string | null;
  proximaEn: string | null;
}

interface Pendiente {
  uid: string;
  codigo: string;
  venceEn: number;
}

/** Un conflicto en Redis: la versión de Enka y de cuándo era la versión manual con la que se comparó. */
interface ConflictoGuardado {
  enka: EnkaCharacter;
  manualActualizadoEn: string;
}

interface ConflictosGuardados {
  uid: string;
  venceEn: number;
  personajes: Record<string, ConflictoGuardado>;
}

const iso = (fecha: Date | null) => (fecha ? fecha.toISOString() : null);

export function cuentaVista(c: CuentaJuego): CuentaVista {
  return {
    uid: c.uid,
    apodo: c.nickname,
    nivel: c.level,
    verificadaEn: c.verified_at.toISOString(),
    sincronizadaEn: iso(c.synced_at),
    proximaEn: iso(c.next_sync_at),
  };
}

/** Código `AM-` y 6 caracteres sin letras ni números confundibles (R3). */
export function generarCodigo(): string {
  let resto = '';
  for (let i = 0; i < LARGO_CODIGO; i += 1) {
    resto += CARACTERES_CODIGO[randomInt(CARACTERES_CODIGO.length)];
  }
  return `${PREFIJO_CODIGO}${resto}`;
}

// Solo etiquetas de verdad (`<color=#f00>`, `</b>`): un `<3` es texto. \p{Cf} son
// los caracteres invisibles que agregan algunos teclados al pegar.
const normalizarFirma = (texto: string) =>
  texto
    .replace(/<\/?[a-z]+(?:=[^<>]*)?>/gi, '')
    .replace(/[\s\p{Cf}]+/gu, '')
    .toUpperCase();

/** R5: sin etiquetas de color, sin espacios y sin distinguir mayúsculas. */
export const firmaContiene = (firma: string | null, codigo: string) =>
  firma !== null && normalizarFirma(firma).includes(normalizarFirma(codigo));

/** Vincular, verificar, sincronizar y desvincular el UID (US-16, T4 y T5). */
@Injectable()
export class GameAccountService {
  private readonly logger = new Logger(GameAccountService.name);

  constructor(
    private readonly repo: PlayerCharactersRepo,
    private readonly showcases: ShowcaseService,
    private readonly estado: OAuthEstadoService,
    private readonly limites: LimiteSimpleService,
    private readonly catalogo: CatalogoJuego,
    private readonly email: EmailService,
  ) {}

  async ver(userId: string): Promise<{
    cuenta: CuentaVista | null;
    pendiente: PendienteVista | null;
  }> {
    const cuenta = await this.db(() => this.repo.cuenta(userId));
    const pendiente = await this.leerPendiente(userId);
    return {
      cuenta: cuenta ? cuentaVista(cuenta) : null,
      pendiente: pendiente
        ? {
            uid: pendiente.uid,
            codigo: pendiente.codigo,
            venceEn: new Date(pendiente.venceEn).toISOString(),
          }
        : null,
    };
  }

  /** R1-R4. No consulta a Enka ni dice si el UID es de otra cuenta. */
  async vincular(userId: string, uid: string): Promise<PendienteVista> {
    if (await this.db(() => this.repo.cuenta(userId))) {
      throw cuentaYaVinculada();
    }
    const cupo = reglaVinculoUid(userId);
    const espera = await this.limites.reservar(cupo);
    if (espera > 0) {
      throw new LimiteExcedidoException(MENSAJES.demasiadosVinculos, espera);
    }

    const pendiente: Pendiente = {
      uid,
      codigo: generarCodigo(),
      venceEn: Date.now() + VIGENCIA_CODIGO_SEGUNDOS * 1000,
    };
    await conCupo(this.limites, this.logger, cupo, () =>
      this.estado.guardar(
        claveVinculo(userId),
        pendiente,
        VIGENCIA_CODIGO_SEGUNDOS,
      ),
    );
    return {
      uid,
      codigo: pendiente.codigo,
      venceEn: new Date(pendiente.venceEn).toISOString(),
    };
  }

  /** R5-R9, R8, R24: lee la firma, traspasa el UID si hace falta y guarda los personajes. */
  async verificar(userId: string): Promise<{
    cuenta: CuentaVista;
    mostrados: boolean;
    guardados: number;
    conflictos: ConflictoVista[];
  }> {
    const pendiente = await this.leerPendiente(userId);
    if (!pendiente) throw sinCodigo();
    if (await this.db(() => this.repo.cuenta(userId))) {
      throw cuentaYaVinculada();
    }

    const { showcase, expiraEn } = await this.showcases.obtener(pendiente.uid);
    if (!firmaContiene(showcase.firma, pendiente.codigo)) {
      throw new CodigoNoVisibleException(
        Math.max(1, Math.ceil((expiraEn.getTime() - Date.now()) / 1000)),
      );
    }

    // Si pidió otro código mientras se consultaba, esta prueba ya no vale.
    const vigente = await this.leerPendiente(userId);
    if (
      !vigente ||
      vigente.uid !== pendiente.uid ||
      vigente.codigo !== pendiente.codigo
    ) {
      throw sinCodigo();
    }

    const ahora = new Date();
    const mostrados = showcase.mostrados && showcase.personajes.length > 0;
    let resultado;
    try {
      resultado = await this.db(() =>
        this.repo.transaccion(async (tx) => {
          // Serializa a quienes verifican el mismo UID: gana el último y los demás se traspasan.
          await tx.bloquearUid(pendiente.uid);
          if (await tx.bloquearCuentaDe(userId)) throw cuentaYaVinculada();
          await tx.bloquearPersonajes(userId);

          const anterior = await tx.cuentaPorUid(pendiente.uid);
          if (anterior) {
            await tx.borrarCuenta(anterior.id);
            // Después de la fila de su cuenta, nunca antes: así espera a que su desvincular o
            // sincronizar (que toman la cuenta y luego los personajes) terminen sin interbloqueo.
            await tx.bloquearPersonajes(anterior.user_id);
            await tx.borrarPersonajesEnka(anterior.user_id);
          }
          const cuenta = await tx.crearCuenta({
            user_id: userId,
            uid: pendiente.uid,
            nickname: showcase.apodo,
            level: showcase.nivel,
            verified_at: ahora,
            synced_at: mostrados ? ahora : null,
            next_sync_at: expiraEn,
          });
          const aplicado = mostrados
            ? await aplicarPersonajes(tx, userId, showcase.personajes, ahora)
            : { guardados: 0, conflictos: [] };
          return { cuenta, aplicado, anterior };
        }),
      );
    } catch (error) {
      if (error instanceof CuentaDuplicadaError) throw cuentaYaVinculada();
      throw error;
    }

    // Lo que viene después no cambia el resultado: el UID ya está vinculado.
    await this.limpiarPendiente(userId);
    await this.guardarConflictos(
      userId,
      pendiente.uid,
      resultado.aplicado.conflictos,
    );
    if (resultado.anterior) {
      enviarEnSegundoPlano(
        this.email,
        this.logger,
        {
          to: resultado.anterior.email,
          ...emailUidTraspasado(pendiente.uid.slice(-3)),
        },
        'de traspaso de UID',
      );
    }

    return {
      cuenta: cuentaVista(resultado.cuenta),
      mostrados,
      guardados: resultado.aplicado.guardados,
      conflictos: await this.vistaConflictos(resultado.aplicado.conflictos),
    };
  }

  /** R10-R19, R33: trae los personajes visibles y guarda lo que corresponde. */
  async sincronizar(userId: string): Promise<ResultadoSync> {
    const cuenta = await this.db(() => this.repo.cuenta(userId));
    if (!cuenta) throw cuentaNoVinculada();

    const { showcase, expiraEn } = await this.showcases.obtener(cuenta.uid);
    if (!showcase.mostrados || showcase.personajes.length === 0) {
      // R16: no se borra ni cambia nada.
      return {
        mostrados: false,
        guardados: 0,
        conflictos: [],
        sincronizadoEn: iso(cuenta.synced_at),
        proximaEn: iso(cuenta.next_sync_at),
      };
    }

    const ahora = new Date();
    const aplicado = await this.db(() =>
      this.repo.transaccion(async (tx) => {
        // Con la fila bloqueada, desvincular o traspasar el UID espera a que termine.
        const actual = await tx.bloquearCuentaDe(userId);
        if (!actual) throw cuentaNoVinculada();
        if (actual.uid !== showcase.uid) throw cuentaCambio();
        await tx.bloquearPersonajes(userId);

        const resultado = await aplicarPersonajes(
          tx,
          userId,
          showcase.personajes,
          ahora,
        );
        await tx.actualizarCuenta(actual.id, {
          nickname: showcase.apodo,
          level: showcase.nivel,
          synced_at: ahora,
          next_sync_at: expiraEn,
        });
        return resultado;
      }),
    );

    await this.guardarConflictos(userId, showcase.uid, aplicado.conflictos);
    return {
      mostrados: true,
      guardados: aplicado.guardados,
      conflictos: await this.vistaConflictos(aplicado.conflictos),
      sincronizadoEn: ahora.toISOString(),
      proximaEn: expiraEn.toISOString(),
    };
  }

  /** R33, R34: reemplaza el personaje manual por la versión de Enka guardada. Sin consultar a Enka. */
  async resolverConflicto(
    userId: string,
    characterId: number,
  ): Promise<PersonajeVista> {
    const guardados = await this.leerConflictos(userId);
    const conflicto = guardados?.personajes[String(characterId)];
    if (!guardados || !conflicto) throw conflictoVencido();

    const ahora = new Date();
    await this.db(() =>
      this.repo.transaccion(async (tx) => {
        const cuenta = await tx.bloquearCuentaDe(userId);
        if (!cuenta || cuenta.uid !== guardados.uid) throw conflictoVencido();
        await tx.bloquearPersonajes(userId);
        const actual = await tx.personaje(userId, characterId);
        // Si la versión manual cambió después de comparar, esa edición no se pisa.
        if (
          actual?.source !== 'manual' ||
          actual.updated_at.toISOString() !== conflicto.manualActualizadoEn
        ) {
          throw conflictoVencido();
        }
        await tx.reemplazarPorEnka(userId, conflicto.enka, ahora);
      }),
    );

    // Quita solo este conflicto; los demás siguen hasta que venza su tiempo.
    try {
      delete guardados.personajes[String(characterId)];
      if (Object.keys(guardados.personajes).length === 0) {
        await this.estado.tomar(claveConflictos(userId));
      } else {
        const resto = Math.ceil((guardados.venceEn - Date.now()) / 1000);
        if (resto > 0) {
          await this.estado.guardar(claveConflictos(userId), guardados, resto);
        }
      }
    } catch {
      this.logger.warn('No se pudo actualizar la lista de conflictos');
    }

    const guardado = await this.db(() =>
      this.repo.personaje(userId, characterId),
    );
    const [vista] = await this.vistas(
      guardado ? [desdeGuardado(guardado)] : [],
    );
    return vista;
  }

  /** R24: borra el vínculo y los personajes de Enka; los manuales se conservan. */
  async desvincular(userId: string): Promise<void> {
    await this.db(() =>
      this.repo.transaccion(async (tx) => {
        const cuenta = await tx.bloquearCuentaDe(userId);
        if (cuenta) await tx.borrarCuenta(cuenta.id);
        await tx.bloquearPersonajes(userId);
        await tx.borrarPersonajesEnka(userId);
      }),
    );
    try {
      await this.estado.tomar(claveVinculo(userId));
      await this.estado.tomar(claveConflictos(userId));
    } catch {
      // El vínculo ya no existe; un código o conflicto suelto vence solo y no sirve sin cuenta.
      this.logger.warn('No se pudo limpiar el estado pendiente en Redis');
    }
  }

  private async leerPendiente(userId: string): Promise<Pendiente | null> {
    const valor = (await this.estado.leer(
      claveVinculo(userId),
    )) as Partial<Pendiente> | null;
    if (
      typeof valor?.uid !== 'string' ||
      typeof valor.codigo !== 'string' ||
      typeof valor.venceEn !== 'number' ||
      valor.venceEn <= Date.now()
    ) {
      return null;
    }
    return valor as Pendiente;
  }

  private async limpiarPendiente(userId: string): Promise<void> {
    try {
      await this.estado.tomar(claveVinculo(userId));
    } catch {
      this.logger.warn('No se pudo borrar el código pendiente');
    }
  }

  private async leerConflictos(
    userId: string,
  ): Promise<ConflictosGuardados | null> {
    const valor = (await this.estado.leer(
      claveConflictos(userId),
    )) as Partial<ConflictosGuardados> | null;
    if (
      typeof valor?.uid !== 'string' ||
      typeof valor.venceEn !== 'number' ||
      valor.venceEn <= Date.now() ||
      !valor.personajes ||
      typeof valor.personajes !== 'object'
    ) {
      return null;
    }
    // Lo guardado con el formato anterior (la versión de Enka sola) cuenta como vencido.
    const personajes = Object.fromEntries(
      Object.entries(valor.personajes).filter(
        ([, c]) =>
          typeof (c as Partial<ConflictoGuardado> | null)
            ?.manualActualizadoEn === 'string' &&
          typeof (c as Partial<ConflictoGuardado>).enka === 'object' &&
          (c as Partial<ConflictoGuardado>).enka !== null,
      ),
    ) as Record<string, ConflictoGuardado>;
    return { uid: valor.uid, venceEn: valor.venceEn, personajes };
  }

  /** Reemplaza los conflictos del usuario; sin conflictos, borra los anteriores. */
  private async guardarConflictos(
    userId: string,
    uid: string,
    conflictos: ConflictoCrudo[],
  ): Promise<void> {
    try {
      if (conflictos.length === 0) {
        await this.estado.tomar(claveConflictos(userId));
        return;
      }
      const datos: ConflictosGuardados = {
        uid,
        venceEn: Date.now() + VIGENCIA_CONFLICTOS_SEGUNDOS * 1000,
        personajes: Object.fromEntries(
          conflictos.map((c) => [
            String(c.enka.character_id),
            {
              enka: c.enka,
              manualActualizadoEn: c.manual.updated_at.toISOString(),
            },
          ]),
        ),
      };
      await this.estado.guardar(
        claveConflictos(userId),
        datos,
        VIGENCIA_CONFLICTOS_SEGUNDOS,
      );
    } catch {
      // Los personajes ya están guardados: sincronizar de nuevo vuelve a mostrar los conflictos.
      this.logger.warn('No se pudieron guardar los conflictos en Redis');
    }
  }

  private async vistas(
    personajes: PersonajeParaVista[],
  ): Promise<PersonajeVista[]> {
    const catalogo = await this.db(() =>
      this.catalogo.cargar(idsDe(personajes)),
    );
    return personajes.map((p) => vistaPersonaje(p, catalogo));
  }

  private async vistaConflictos(
    conflictos: ConflictoCrudo[],
  ): Promise<ConflictoVista[]> {
    if (conflictos.length === 0) return [];
    const catalogo = await this.db(() =>
      this.catalogo.cargar(
        idsDe(
          conflictos.flatMap((c) => [
            desdeGuardado(c.manual),
            desdeEnka(c.enka),
          ]),
        ),
      ),
    );
    return conflictos.map((c) => ({
      characterId: c.enka.character_id,
      manual: vistaPersonaje(desdeGuardado(c.manual), catalogo),
      enka: vistaPersonaje(desdeEnka(c.enka), catalogo),
    }));
  }

  private db<T>(operacion: () => Promise<T>): Promise<T> {
    return consultarDependencia(operacion);
  }
}
