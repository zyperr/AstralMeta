import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LightConesController } from './lightCone.controller.js';
import { LightConesService } from './lightCone.service.js';
import { LightCones } from './lightCone.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([LightCones])],
  controllers: [LightConesController],
  providers: [LightConesService],
  exports: [LightConesService], 
})
export class LightConesModule {}