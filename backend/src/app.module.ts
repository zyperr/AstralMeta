import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { join } from 'path';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CharacterModule } from './characters/character.module.js';
import { ItemsModule } from './items/items.module.js';

import { RelicModule } from './relics/relics.module.js';
import { SearchModule } from './globalSearch/globalSearch.module.js';
import { LightConesModule } from './lightCones/lightCone.module.js';
import { ProgressionModule } from './progression/progression.module.js';
import { DomainsModule } from './domains/domains.module.js';
import { TiersModule } from './tiers/tiers.module.js';
import { BuildsModule } from './builds/builds.module.js';
import { TeamStatsModule } from './teamStats/team-stats.module.js';
import { SummariesModule } from './summaries/summaries.module.js';
import { ContentStatusModule } from './contentStatus/content-status.module.js';
import { UsersModule } from './users/users.module.js';
import { RedisModule } from './redis/redis.module.js';
import { AuthModule } from './auth/auth.module.js';
import { RegistroModule } from './registro/registro.module.js';
import { OAuthModule } from './oauth/oauth.module.js';
import { CuentaModule } from './cuenta/cuenta.module.js';
import { EnkaModule } from './enka/enka.module.js';
import { PlayerCharactersModule } from './playerCharacters/player-characters.module.js';
import { dbOptions } from './database/data-options.js';
import { createValidationPipe } from './common/validation.js';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Un solo .env en la raíz del monorepo (lo comparte con docker-compose).
      // pnpm corre el backend con cwd = backend/, por eso '..'. Si una variable está en
      // los dos archivos, gana el primero; backend/.env queda solo como respaldo opcional.
      envFilePath: [
        join(process.cwd(), '..', '.env'),
        join(process.cwd(), '.env'),
      ],
    }),
    CharacterModule,
    RelicModule,
    ItemsModule,
    SearchModule,
    LightConesModule,
    ProgressionModule,
    DomainsModule,
    TiersModule,
    BuildsModule,
    SummariesModule,
    TeamStatsModule,
    ContentStatusModule,
    UsersModule,
    RedisModule,
    AuthModule,
    RegistroModule,
    OAuthModule,
    CuentaModule,
    EnkaModule,
    PlayerCharactersModule,
    // Tarea diaria del borrado de cuentas (US-24, R32).
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: () => ({
        ...dbOptions(),
        autoLoadEntities: true,
        migrationsRun: true,
      }),
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_PIPE, useValue: createValidationPipe() },
  ],
})
export class AppModule {}
