import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterBuild } from '../builds/character-build.entity.js';
import { Character } from '../entities/character.entity.js';
import { CharacterSummary } from '../summaries/character-summary.entity.js';
import { CharacterTier } from '../tiers/character-tier.entity.js';
import { ContentStatusController } from './content-status.controller.js';
import { ContentStatusService } from './content-status.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CharacterTier,
      Character,
      CharacterBuild,
      CharacterSummary,
    ]),
  ],
  controllers: [ContentStatusController],
  providers: [ContentStatusService],
})
export class ContentStatusModule {}
