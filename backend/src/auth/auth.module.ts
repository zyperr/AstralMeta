import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { RedisModule } from '../redis/redis.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { LoginRateLimiterService } from './login-rate-limiter.service.js';
import { RolesGuard } from './roles.guard.js';
import { SessionTokenService } from './session-token.service.js';

@Module({
  // Sin secreto en el módulo: se pasa en cada firma para que su falta no
  // impida arrancar.
  imports: [JwtModule.register({}), UsersModule, RedisModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionTokenService,
    AdminApiKeyGuard,
    LoginRateLimiterService,
    // El orden importa: RolesGuard usa lo que deja JwtAuthGuard.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  // El registro abre la sesión al verificar el email.
  exports: [AuthService],
})
export class AuthModule implements OnModuleInit {
  private readonly logger = new Logger(AuthModule.name);

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    if (this.config.get<string>('NODE_ENV') !== 'production') return;
    if (this.config.get<string>('WEB_PROXY_SECRET')?.trim()) return;
    this.logger.warn(
      'Falta WEB_PROXY_SECRET: todos los visitantes comparten un solo contador de intentos de inicio de sesión por IP',
    );
  }
}
