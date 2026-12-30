import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AuthModule } from '../auth/auth.module.js';
import { EmailModule } from '../email/email.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { RegistroModule } from '../registro/registro.module.js';
import { UsersModule } from '../users/users.module.js';
import { BorradoCuentasTarea } from './borrado-cuentas.tarea.js';
import { CuentaController } from './cuenta.controller.js';
import { CuentaService } from './cuenta.service.js';

/** Los datos de la cuenta no se guardan en ninguna caché, tampoco los errores. */
function noGuardar(_request: Request, response: Response, next: NextFunction) {
  response.setHeader('Cache-Control', 'no-store');
  next();
}

/**
 * Configuración de la cuenta del jugador y tarea diaria del borrado (US-24,
 * T6). RegistroModule aporta los códigos y los límites; OAuthModule, la
 * confirmación con el proveedor.
 */
@Module({
  imports: [UsersModule, AuthModule, EmailModule, RegistroModule, OAuthModule],
  controllers: [CuentaController],
  providers: [CuentaService, BorradoCuentasTarea],
})
export class CuentaModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(noGuardar).forRoutes(CuentaController);
  }
}
