import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { CharacterSummary } from './character-summary.entity.js';
import { SummariesController } from './summaries.controller.js';
import { SummariesService } from './summaries.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([CharacterSummary, Character]),
    WebCacheModule,
  ],
  controllers: [SummariesController],
  providers: [SummariesService],
  exports: [SummariesService],
})
export class SummariesModule {}
