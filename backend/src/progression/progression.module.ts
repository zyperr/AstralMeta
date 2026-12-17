import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DimbreathModule } from '../dimbreath/dimbreath.module.js';
import { Item } from '../entities/items.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { ExpLevel } from './entities/exp-level.entity.js';
import { ExpMaterial } from './entities/exp-material.entity.js';
import { ProgressionController } from './progression.controller.js';
import { ProgressionService } from './progression.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ExpLevel, ExpMaterial, Item]),
    DimbreathModule,
    WebCacheModule,
  ],
  controllers: [ProgressionController],
  providers: [ProgressionService],
  exports: [ProgressionService],
})
export class ProgressionModule {}
