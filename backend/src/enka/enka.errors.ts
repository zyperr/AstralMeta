/** Por qué falló una consulta a Enka. Cada motivo lo traduce el llamador (T4/T5). */
export type EnkaMotivo =
  | 'uid_invalido'
  | 'no_encontrado'
  | 'mantenimiento'
  | 'limite'
  | 'no_disponible';

const MENSAJES: Record<EnkaMotivo, string> = {
  uid_invalido: 'El UID no es válido.',
  no_encontrado: 'Enka no encontró ese UID.',
  mantenimiento: 'Enka está en mantenimiento.',
  limite: 'Enka pidió frenar las consultas.',
  no_disponible: 'Enka no está disponible o respondió algo inesperado.',
};

/**
 * Error tipado del cliente de Enka. El mensaje es fijo: nunca lleva el UID, el
 * apodo ni la firma, para que ningún registro los filtre.
 */
export class EnkaError extends Error {
  constructor(
    readonly motivo: EnkaMotivo,
    // Estado HTTP de Enka; null si no hubo respuesta o no se consultó.
    readonly estado: number | null = null,
    // Solo con `limite`: segundos a esperar, entre 60 y 3600.
    readonly esperaSegundos?: number,
  ) {
    super(MENSAJES[motivo]);
    this.name = 'EnkaError';
  }
}
