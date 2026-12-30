import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { NextFunction, Request, Response } from 'express';
import { EmailModule } from '../email/email.module.js';
import { EnkaModule } from '../enka/enka.module.js';
import { OAuthEstadoService } from '../oauth/oauth-estado.js';
import { RedisModule } from '../redis/redis.module.js';
import { RegistroModule } from '../registro/registro.module.js';
import { CatalogoJuego, CatalogoJuegoTypeOrm } from './catalogo-juego.js';
import { GameAccountController } from './game-account.controller.js';
import { GameAccountService } from './game-account.service.js';
import { GameAccount } from './game-account.entity.js';
import { PlayerCharacter } from './player-character.entity.js';
import { PlayerCharactersController } from './player-characters.controller.js';
import { PlayerCharactersRepo } from './player-characters.repo.js';
import { PlayerCharactersTypeOrmRepo } from './player-characters.repo.typeorm.js';
import { PlayerCharactersService } from './player-characters.service.js';
import { PlayerRelic } from './player-relic.entity.js';
import { ShowcaseService } from './showcase.service.js';

/** Los datos del jugador no se guardan en ninguna caché, tampoco los errores. */
function noGuardar(_request: Request, response: Response, next: NextFunction) {
  response.setHeader('Cache-Control', 'no-store');
  next();
}

/**
 * Personajes del jugador (US-16): UID vinculado, sincronización con Enka y
 * personajes guardados. RegistroModule aporta los límites atómicos.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([GameAccount, PlayerCharacter, PlayerRelic]),
    EnkaModule,
    RedisModule,
    RegistroModule,
    EmailModule,
  ],
  controllers: [GameAccountController, PlayerCharactersController],
  providers: [
    OAuthEstadoService,
    ShowcaseService,
    GameAccountService,
    PlayerCharactersService,
    { provide: PlayerCharactersRepo, useClass: PlayerCharactersTypeOrmRepo },
    { provide: CatalogoJuego, useClass: CatalogoJuegoTypeOrm },
  ],
  exports: [TypeOrmModule],
})
export class PlayerCharactersModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(noGuardar)
      .forRoutes(GameAccountController, PlayerCharactersController);
  }
}
