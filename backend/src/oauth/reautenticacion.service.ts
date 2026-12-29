import { Injectable } from '@nestjs/common';
import type { OAuthProvider } from '../users/user.constants.js';
import { DURACION_REAUTENTICACION_SEGUNDOS } from './oauth.constants.js';
import { OAuthEstadoService } from './oauth-estado.js';

const claveReautenticacion = (userId: string) => `auth:reauth:${userId}`;

/**
 * Prueba de que la persona volvió a ingresar con su proveedor en los últimos
 * 10 minutos (R29). La deja el modo `confirmar` de OAuth y la gasta el borrado
 * de una cuenta sin contraseña. Sin Redis responde 503.
 */
@Injectable()
export class ReautenticacionService {
  constructor(private readonly estado: OAuthEstadoService) {}

  async marcar(userId: string, provider: OAuthProvider): Promise<void> {
    await this.estado.guardar(
      claveReautenticacion(userId),
      { provider },
      DURACION_REAUTENTICACION_SEGUNDOS,
    );
  }

  /** `true` si había una confirmación vigente; la borra: sirve una sola vez. */
  async consumir(userId: string): Promise<boolean> {
    return (await this.estado.tomar(claveReautenticacion(userId))) !== null;
  }
}
