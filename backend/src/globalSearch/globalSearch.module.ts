import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SearchService } from './globalSearch.service.js';
import { SearchController } from './globalSearch.controller.js';
import { Character } from '../entities/character.entity.js';
import { Item } from '../entities/items.entity.js';
import { LightCones } from '../lightCones/lightCone.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Character, LightCones, Item])],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
