import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LightConesController } from './lightCone.controller.js';
import { LightConesService } from './lightCone.service.js';
import { LightCones } from './lightCone.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { SearchModule } from '../globalSearch/globalSearch.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([LightCones]), WebCacheModule, SearchModule],
  controllers: [LightConesController],
  providers: [LightConesService],
  exports: [LightConesService], 
})
export class LightConesModule {}