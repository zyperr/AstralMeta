import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { EmailModule } from '../email/email.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { EmailCode } from '../users/email-code.entity.js';
import { UsersModule } from '../users/users.module.js';
import { EmailCodesService } from './email-codes.service.js';
import { LimiteSimpleService } from './limite-simple.service.js';
import { RegistroController } from './registro.controller.js';
import { RegistroService } from './registro.service.js';

/** Registro con email, verificación, reenvío y consulta de nombres (US-24). */
@Module({
  imports: [
    TypeOrmModule.forFeature([EmailCode]),
    UsersModule,
    EmailModule,
    RedisModule,
    AuthModule,
  ],
  controllers: [RegistroController],
  providers: [RegistroService, EmailCodesService, LimiteSimpleService],
  exports: [EmailCodesService, LimiteSimpleService],
})
export class RegistroModule {}
