import { Injectable } from '@nestjs/common';
import type { OAuthProvider } from '../users/user.constants.js';
import { DURACION_REAUTENTICACION_SEGUNDOS } from './oauth.constants.js';
import { OAuthEstadoService } from './oauth-estado.js';

const claveReautenticacion = (userId: string, jti: string) =>
  `auth:reauth:${userId}:${jti}`;

/** Con qué se confirmó la identidad. */
export type MetodoConfirmacion = OAuthProvider | 'password';

/**
 * Prueba de que la persona volvió a confirmar su identidad en los últimos 10
 * minutos, con su contraseña o con su proveedor (R27, R29). Es por usuario y
 * por sesión (`jti`): la confirmación del dueño no le sirve a otra sesión
 * abierta de la misma cuenta. Vincular o quitar métodos la comprueba sin
 * gastarla; el borrado de una cuenta sin contraseña la gasta. Sin Redis
 * responde 503.
 */
@Injectable()
export class ReautenticacionService {
  constructor(private readonly estado: OAuthEstadoService) {}

  async marcar(
    userId: string,
    jti: string,
    metodo: MetodoConfirmacion,
  ): Promise<void> {
    await this.estado.guardar(
      claveReautenticacion(userId, jti),
      { metodo },
      DURACION_REAUTENTICACION_SEGUNDOS,
    );
  }

  /** `true` si esta sesión tiene una confirmación vigente; no la gasta. */
  async vigente(userId: string, jti: string): Promise<boolean> {
    return (await this.estado.leer(claveReautenticacion(userId, jti))) !== null;
  }

  /** `true` si había una confirmación vigente; la borra: sirve una sola vez. */
  async consumir(userId: string, jti: string): Promise<boolean> {
    return (
      (await this.estado.tomar(claveReautenticacion(userId, jti))) !== null
    );
  }
}
