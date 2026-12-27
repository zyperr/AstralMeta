import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { CharacterPartner } from './entities/character-partner.entity.js';
import { CharacterPlayStat } from './entities/character-play-stat.entity.js';
import { TeamStatSnapshot } from './entities/team-stat-snapshot.entity.js';
import { TeamUsage } from './entities/team-usage.entity.js';
import {
  CharacterTeamsController,
  TeamStatsController,
} from './team-stats.controller.js';
import { TeamStatsService } from './team-stats.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Character,
      TeamStatSnapshot,
      TeamUsage,
      CharacterPartner,
      CharacterPlayStat,
    ]),
    WebCacheModule,
  ],
  controllers: [TeamStatsController, CharacterTeamsController],
  providers: [TeamStatsService],
  exports: [TeamStatsService],
})
export class TeamStatsModule {}
