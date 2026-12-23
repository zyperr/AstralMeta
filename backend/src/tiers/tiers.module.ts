import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { CharacterTier } from './character-tier.entity.js';
import { TiersController } from './tiers.controller.js';
import { TiersService } from './tiers.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([CharacterTier, Character]), WebCacheModule],
  controllers: [TiersController],
  providers: [TiersService],
})
export class TiersModule {}
