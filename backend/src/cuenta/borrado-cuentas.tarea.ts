import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { UsersService } from '../users/users.service.js';
import { DIAS_GRACIA_BORRADO } from '../users/utils/borrado.js';
import { errorCode } from '../users/utils/error-code.js';

/**
 * Tarea diaria del borrado definitivo (R32): borra las cuentas `user` cuya
 * gracia de 14 días venció. Sus métodos y códigos se van por las FK en cascada.
 */
@Injectable()
export class BorradoCuentasTarea {
  private readonly logger = new Logger(BorradoCuentasTarea.name);

  constructor(private readonly users: UsersService) {}

  /** Todos los días a las 03:00 (hora del servidor). Nunca rechaza. */
  @Cron('0 3 * * *', { name: 'borrado-cuentas' })
  async ejecutar(): Promise<void> {
    try {
      await this.purgar();
    } catch (error) {
      // Solo el código: el error de la base puede traer datos.
      this.logger.warn(
        `Borrado diario: falló (${errorCode(error) ?? 'sin código'}); se reintenta mañana.`,
      );
    }
  }

  /** Borra las cuentas vencidas y registra cuántas. */
  async purgar(): Promise<number> {
    const borradas = await this.users.borrarVencidas(DIAS_GRACIA_BORRADO);
    this.logger.log(
      `Borrado diario: se borraron ${borradas} cuentas vencidas.`,
    );
    return borradas;
  }
}
