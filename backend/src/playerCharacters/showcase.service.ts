import { Injectable, Logger } from '@nestjs/common';
import { EnkaClient } from '../enka/enka.client.js';
import { EnkaError } from '../enka/enka.errors.js';
import type { EnkaShowcase } from '../enka/enka.types.js';
import { OAuthEstadoService } from '../oauth/oauth-estado.js';
import { LimiteSimpleService } from '../registro/limite-simple.service.js';
import { LimiteExcedidoException } from '../registro/limite-excedido.exception.js';
import { reglaConsultaEnka } from '../registro/limites.js';
import {
  CLAVE_PAUSA,
  claveShowcase,
  EnkaNoDisponibleException,
  MENSAJES,
  uidNoEncontrado,
} from './game-account.constants.js';

export interface RespuestaShowcase {
  showcase: EnkaShowcase;
  /** Cuándo vence la respuesta guardada: antes no hay datos nuevos que pedir. */
  expiraEn: Date;
}

const esRespuesta = (
  valor: unknown,
  uid: string,
): valor is { expiraEn: number; showcase: EnkaShowcase } => {
  const v = valor as { expiraEn?: unknown; showcase?: EnkaShowcase } | null;
  return (
    typeof v?.expiraEn === 'number' &&
    v.showcase?.uid === uid &&
    Array.isArray(v.showcase.personajes)
  );
};

/**
 * Única puerta a Enka (R13-R15). Reusa la respuesta guardada hasta que vence su
 * `ttl`; si no hay, reserva de forma atómica 1 consulta por minuto por UID, así
 * que consultas en paralelo hacen una sola llamada. Un 429 de Enka frena a todas
 * las cuentas. Nunca registra el UID, el apodo ni la firma.
 */
@Injectable()
export class ShowcaseService {
  private readonly logger = new Logger(ShowcaseService.name);

  constructor(
    private readonly enka: EnkaClient,
    private readonly estado: OAuthEstadoService,
    private readonly limites: LimiteSimpleService,
  ) {}

  async obtener(uid: string): Promise<RespuestaShowcase> {
    const guardada = await this.leerGuardada(uid);
    if (guardada) return guardada;

    const pausa = await this.esperaDePausa();
    if (pausa > 0) throw new EnkaNoDisponibleException(pausa);

    const espera = await this.limites.reservar(reglaConsultaEnka(uid));
    if (espera > 0) {
      throw new LimiteExcedidoException(MENSAJES.consultaEnCurso, espera);
    }

    let showcase: EnkaShowcase;
    try {
      showcase = await this.enka.showcase(uid);
    } catch (error) {
      throw await this.traducir(error);
    }

    const expiraEn = new Date(Date.now() + showcase.ttlSegundos * 1000);
    try {
      await this.estado.guardar(
        claveShowcase(uid),
        { expiraEn: expiraEn.getTime(), showcase },
        showcase.ttlSegundos,
      );
    } catch {
      // Sin caché igual se usa lo que llegó; el límite por UID sigue protegiendo a Enka.
      this.logger.warn('No se pudo guardar la respuesta de Enka en Redis');
    }
    return { showcase, expiraEn };
  }

  private async leerGuardada(uid: string): Promise<RespuestaShowcase | null> {
    const valor = await this.estado.leer(claveShowcase(uid));
    if (!esRespuesta(valor, uid) || valor.expiraEn <= Date.now()) return null;
    return { showcase: valor.showcase, expiraEn: new Date(valor.expiraEn) };
  }

  private async esperaDePausa(): Promise<number> {
    const valor = (await this.estado.leer(CLAVE_PAUSA)) as {
      hasta?: unknown;
    } | null;
    if (typeof valor?.hasta !== 'number') return 0;
    return Math.max(0, Math.ceil((valor.hasta - Date.now()) / 1000));
  }

  private async traducir(error: unknown): Promise<Error> {
    if (!(error instanceof EnkaError)) {
      this.logger.warn('Falló la consulta a Enka (error inesperado)');
      return new EnkaNoDisponibleException();
    }
    this.logger.warn(
      `Falló la consulta a Enka (${error.motivo}, estado ${error.estado ?? 'sin respuesta'})`,
    );
    if (error.motivo === 'no_encontrado' || error.motivo === 'uid_invalido') {
      return uidNoEncontrado();
    }
    if (error.motivo === 'limite') {
      const espera = error.esperaSegundos ?? 60;
      try {
        await this.estado.guardar(
          CLAVE_PAUSA,
          { hasta: Date.now() + espera * 1000 },
          espera,
        );
      } catch {
        this.logger.warn('No se pudo guardar la pausa de Enka en Redis');
      }
      return new EnkaNoDisponibleException(espera);
    }
    return new EnkaNoDisponibleException();
  }
}
