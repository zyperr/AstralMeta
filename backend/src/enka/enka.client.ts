import { readFileSync } from 'node:fs';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { EnkaError, type EnkaMotivo } from './enka.errors.js';
import { EnkaShapeError, parseEnkaShowcase } from './enka-showcase.parser.js';
import type { EnkaShowcase } from './enka.types.js';

/** Token para inyectar otro `fetch` (los tests usan uno falso). */
export const ENKA_FETCH = Symbol('ENKA_FETCH');

// Host constante: el UID solo entra en la ruta, nunca en el host.
const ENKA_URL = 'https://enka.network/api/hsr/uid/';
const REPOSITORIO = 'https://github.com/zyperr/AstralMeta';
const UID_VALIDO = /^[1-9][0-9]{8}$/;
const TIEMPO_MAXIMO_MS = 10_000;
const MAX_BYTES = 1024 * 1024;
const ESPERA_MIN_SEGUNDOS = 60;
const ESPERA_MAX_SEGUNDOS = 3600;

function leerVersion(): string {
  try {
    const paquete = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as { version?: unknown };
    return typeof paquete.version === 'string' ? paquete.version : '0.0.0';
  } catch {
    return '0.0.0';
  }
}
const VERSION = leerVersion();

function userAgent(): string {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const contacto =
    sitio && /^https?:\/\/[\x21-\x7e]+$/.test(sitio) && !/[()]/.test(sitio)
      ? sitio
      : REPOSITORIO;
  return `AstralMeta/${VERSION} (+${contacto})`;
}

/** `Retry-After` (segundos o fecha HTTP) acotado entre 60 y 3600; 60 si falta o es ilegible. */
function esperaSegundos(cabecera: string | null): number {
  const acotar = (s: number) =>
    Math.min(ESPERA_MAX_SEGUNDOS, Math.max(ESPERA_MIN_SEGUNDOS, s));
  const valor = cabecera?.trim();
  if (!valor) return ESPERA_MIN_SEGUNDOS;
  if (/^\d+$/.test(valor)) return acotar(Number(valor));
  const fecha = /[A-Za-z]/.test(valor) ? Date.parse(valor) : NaN;
  if (Number.isNaN(fecha)) return ESPERA_MIN_SEGUNDOS;
  return acotar(Math.ceil((fecha - Date.now()) / 1000));
}

function motivoDeEstado(estado: number): EnkaMotivo {
  if (estado === 400) return 'uid_invalido';
  if (estado === 404) return 'no_encontrado';
  if (estado === 424) return 'mantenimiento';
  if (estado === 429) return 'limite';
  return 'no_disponible';
}

/**
 * Cliente de Enka.Network (`/api/hsr/uid/<uid>`). Solo lo usa el backend. Valida
 * la respuesta entera antes de devolverla y nunca registra el UID, el apodo ni
 * la firma: solo el motivo y el estado.
 */
@Injectable()
export class EnkaClient {
  private readonly logger = new Logger(EnkaClient.name);

  constructor(
    @Optional() @Inject(ENKA_FETCH) private readonly fetchFn?: typeof fetch,
  ) {}

  async showcase(uid: string): Promise<EnkaShowcase> {
    if (typeof uid !== 'string' || !UID_VALIDO.test(uid)) {
      throw this.fallo('uid_invalido', null, 'UID con formato inválido');
    }

    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
    // Un solo límite para encabezados y cuerpo: al vencer se corta cualquier espera.
    const vencido = new Promise<never>((_, rechazar) => {
      control.signal.addEventListener(
        'abort',
        () => rechazar(new Error('tiempo agotado')),
        { once: true },
      );
    });
    vencido.catch(() => undefined);

    try {
      const peticion = this.fetchFn ?? ((...args) => fetch(...args));
      const respuesta = await Promise.race([
        peticion(`${ENKA_URL}${uid}`, {
          method: 'GET',
          headers: { 'User-Agent': userAgent(), Accept: 'application/json' },
          redirect: 'error',
          signal: control.signal,
        }),
        vencido,
      ]);

      if (respuesta.redirected) {
        this.descartar(respuesta);
        throw this.fallo('no_disponible', respuesta.status, 'redirección');
      }
      if (!respuesta.ok) {
        this.descartar(respuesta);
        const motivo = motivoDeEstado(respuesta.status);
        throw this.fallo(
          motivo,
          respuesta.status,
          undefined,
          motivo === 'limite'
            ? esperaSegundos(respuesta.headers.get('retry-after'))
            : undefined,
        );
      }

      const largo = Number(respuesta.headers.get('content-length'));
      if (Number.isFinite(largo) && largo > MAX_BYTES) {
        this.descartar(respuesta);
        throw this.fallo(
          'no_disponible',
          respuesta.status,
          'cuerpo demasiado grande',
        );
      }

      const texto = await this.leerCuerpo(respuesta, vencido);

      let crudo: unknown;
      try {
        crudo = JSON.parse(texto);
      } catch {
        throw this.fallo('no_disponible', respuesta.status, 'JSON inválido');
      }
      try {
        return parseEnkaShowcase(crudo, uid);
      } catch (error) {
        if (error instanceof EnkaShapeError) {
          throw this.fallo('no_disponible', respuesta.status, error.message);
        }
        throw error;
      }
    } catch (error) {
      if (error instanceof EnkaError) throw error;
      // Solo el tipo del error: su mensaje puede traer la URL y con ella el UID.
      const tipo = error instanceof Error ? error.name : 'desconocido';
      const detalle = control.signal.aborted
        ? 'tiempo agotado'
        : `error de red (${tipo})`;
      throw this.fallo('no_disponible', null, detalle);
    } finally {
      clearTimeout(temporizador);
    }
  }

  /** Lee el cuerpo por partes y corta al pasar 1 MB o al vencer el tiempo. */
  private async leerCuerpo(
    respuesta: Response,
    vencido: Promise<never>,
  ): Promise<string> {
    const lector = respuesta.body?.getReader();
    if (!lector) return '';
    const partes: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await Promise.race([lector.read(), vencido]);
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
          throw this.fallo(
            'no_disponible',
            respuesta.status,
            'cuerpo demasiado grande',
          );
        }
        partes.push(value);
      }
    } catch (error) {
      // Sin esperar: con el cuerpo colgado la cancelación podría no resolver.
      lector.cancel().catch(() => undefined);
      throw error;
    }
    const todo = new Uint8Array(total);
    let posicion = 0;
    for (const parte of partes) {
      todo.set(parte, posicion);
      posicion += parte.byteLength;
    }
    return new TextDecoder('utf-8').decode(todo);
  }

  private descartar(respuesta: Response) {
    respuesta.body?.cancel().catch(() => undefined);
  }

  /** Registra el motivo y el estado (nunca datos del jugador) y arma el error. */
  private fallo(
    motivo: EnkaMotivo,
    estado: number | null,
    detalle?: string,
    espera?: number,
  ): EnkaError {
    this.logger.warn(
      `Consulta a Enka fallida: motivo=${motivo} estado=${estado ?? 'sin respuesta'}${detalle ? ` (${detalle})` : ''}${espera ? ` espera=${espera}s` : ''}`,
    );
    return new EnkaError(motivo, estado, espera);
  }
}
