import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EmailModule } from '../email/email.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { RegistroModule } from '../registro/registro.module.js';
import { UsersModule } from '../users/users.module.js';
import { OAuthHttpClient } from './oauth-http.client.js';
import { OAuthEstadoService } from './oauth-estado.js';
import { OAuthController } from './oauth.controller.js';
import { OAuthService } from './oauth.service.js';
import { ReautenticacionService } from './reautenticacion.service.js';

/** Ingreso, registro y vínculo con Google y Discord (US-24). */
@Module({
  // RegistroModule aporta LimiteSimpleService; EmailModule, los avisos de vínculo.
  imports: [UsersModule, RedisModule, AuthModule, RegistroModule, EmailModule],
  controllers: [OAuthController],
  providers: [
    OAuthService,
    OAuthEstadoService,
    OAuthHttpClient,
    ReautenticacionService,
  ],
  // La cuenta gasta la confirmación del proveedor al borrarse (T6).
  exports: [ReautenticacionService],
})
export class OAuthModule {}
