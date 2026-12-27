import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { Relic } from '../entities/relics.entity.js';
import { LightCones } from '../lightCones/lightCone.entity.js';
import { RelicMainAffix } from '../relics/relic-main-affix.entity.js';
import { RelicSet } from '../relics/relic-set.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { AdminBuildsController } from './admin-builds.controller.js';
import { BuildsController } from './builds.controller.js';
import { BuildsService } from './builds.service.js';
import { CharacterBuild } from './character-build.entity.js';
import { CharacterMainStat } from './character-main-stat.entity.js';
import { MainStatOptionsController } from './main-stat-options.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CharacterBuild,
      CharacterMainStat,
      Character,
      LightCones,
      RelicSet,
      RelicMainAffix,
      Relic,
    ]),
    WebCacheModule,
  ],
  controllers: [
    BuildsController,
    MainStatOptionsController,
    AdminBuildsController,
  ],
  providers: [BuildsService],
  exports: [BuildsService],
})
export class BuildsModule {}
